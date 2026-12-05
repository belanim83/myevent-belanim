// My Event by BELANIM.FR — demandes de titres payantes (Stripe)
// POST /.netlify/functions/paiement  { action, ... }
//  - creer, confirmer : page invités (sans compte)
//  - encaisser, annuler : espace DJ (en-tête Authorization: Bearer <jeton Supabase du DJ>)
//  - devis_envoyer : espace DJ, e-mail du devis au client (SMTP Hostinger si SMTP_PASS est réglé)
//  - acompte_creer, acompte_confirmer : page devis du client (lien secret, sans compte)
// Principe : la carte de l'invité est seulement réservée ; elle est débitée si le DJ accepte
// le titre, et la réservation est annulée s'il le refuse.
import { SUPABASE_URL, SUPABASE_KEY } from '../../js/config.js';
import tls from 'node:tls';

const STRIPE = process.env.STRIPE_SECRET_KEY, SB_SECRET = process.env.SUPABASE_SECRET_KEY;
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
class Err extends Error { constructor(status, msg) { super(msg); this.status = status; } }

// ---- Supabase avec la clé secrète (côté serveur uniquement)
async function adm(path, opt = {}) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...opt, headers: { apikey: SB_SECRET, ...(SB_SECRET.startsWith('eyJ') ? { Authorization: 'Bearer ' + SB_SECRET } : {}), 'Content-Type': 'application/json', Prefer: 'return=representation', ...(opt.headers || {}) } });
  const txt = await r.text();
  if (!r.ok) throw new Error(`Supabase ${r.status} : ${txt.slice(0, 200)}`);
  return txt ? JSON.parse(txt) : null;
}
const one = async (path) => (await adm(path))?.[0] || null;
const patch = (path, body) => adm(path, { method: 'PATCH', body: JSON.stringify(body) });

async function requireDJ(req) {
  const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!jwt) throw new Err(401, 'Connexion requise');
  const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + jwt } });
  if (!r.ok) throw new Err(401, 'Session expirée : reconnectez-vous');
  const u = await r.json();
  const p = await one(`profiles?id=eq.${u.id}&select=role`);
  if (p?.role !== 'dj') throw new Err(403, 'Réservé au compte DJ');
}

// ---- Stripe (API en direct, sans bibliothèque)
function form(obj, prefix = '', out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === 'object') form(v, key, out); else out.append(key, String(v));
  }
  return out;
}
async function stripe(path, params, method = params ? 'POST' : 'GET') {
  const r = await fetch('https://api.stripe.com/v1' + path, {
    method, headers: { Authorization: 'Bearer ' + STRIPE, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params ? form(params) : undefined,
  });
  const j = await r.json();
  if (!r.ok) throw new Err(502, 'Paiement : ' + (j.error?.message || r.status));
  return j;
}

// ---- E-mail (SMTP direct, sans bibliothèque) : SMTP_PASS obligatoire, le reste a des valeurs par défaut
const SMTP = { host: process.env.SMTP_HOST || 'smtp.hostinger.com', port: Number(process.env.SMTP_PORT || 465), user: process.env.SMTP_USER || 'contact@belanim.fr', pass: process.env.SMTP_PASS };
const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
const wrap76 = (s) => s.replace(/.{1,76}/g, '$&\r\n');
function sendMail({ to, subject, text, html }) {
  return new Promise((resolve, reject) => {
    const sock = tls.connect({ host: SMTP.host, port: SMTP.port, servername: SMTP.host });
    sock.setTimeout(15000, () => { sock.destroy(); reject(new Error('Serveur e-mail injoignable')); });
    const boundary = 'b' + Math.random().toString(36).slice(2);
    const msg = [
      `From: BELANIM.FR <${SMTP.user}>`, `To: <${to}>`, `Reply-To: ${SMTP.user}`,
      `Subject: =?UTF-8?B?${b64(subject)}?=`, `Date: ${new Date().toUTCString()}`,
      `Message-ID: <${Date.now()}.${Math.random().toString(36).slice(2)}@belanim.fr>`, 'MIME-Version: 1.0',
      `Content-Type: multipart/alternative; boundary="${boundary}"`, '',
      `--${boundary}`, 'Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: base64', '', wrap76(b64(text)),
      `--${boundary}`, 'Content-Type: text/html; charset=utf-8', 'Content-Transfer-Encoding: base64', '', wrap76(b64(html)),
      `--${boundary}--`, '',
    ].join('\r\n');
    const steps = [
      [220, () => 'EHLO belanim.fr'], [250, () => 'AUTH LOGIN'], [334, () => b64(SMTP.user)], [334, () => b64(SMTP.pass)],
      [235, () => `MAIL FROM:<${SMTP.user}>`], [250, () => `RCPT TO:<${to}>`], [250, () => 'DATA'],
      [354, () => msg.replace(/^\./gm, '..') + '\r\n.'], [250, () => 'QUIT'],
    ];
    let i = 0, buf = '';
    sock.on('data', (chunk) => {
      buf += chunk.toString('utf8');
      const lines = buf.split('\r\n'); buf = lines.pop();
      for (const line of lines) {
        if (/^\d{3}-/.test(line)) continue;          // réponse sur plusieurs lignes : attendre la dernière
        const code = Number(line.slice(0, 3));
        if (i >= steps.length) { sock.end(); return resolve(); }
        if (code !== steps[i][0]) { sock.destroy(); return reject(new Error(`Envoi refusé par le serveur e-mail (${line.slice(0, 80)})`)); }
        sock.write(steps[i][1]() + '\r\n'); i++;
      }
    });
    sock.on('error', (e) => reject(new Error('Serveur e-mail : ' + e.message)));
  });
}
const htmlEsc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const euroTxt = (c) => (c / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
const okSite = (u) => /^https:\/\/([a-z0-9-]+--)?myevent-belanim\.netlify\.app$|^https:\/\/myevent\.belanim\.fr$/.test(u || '');

const isUuid = (v) => /^[0-9a-f-]{36}$/.test(v || '');
const clean = (v, n) => String(v ?? '').trim().slice(0, n);

// ---- Actions
const actions = {
  // L'invité a choisi son titre : on crée la demande (cachée au DJ) et la réservation de carte
  async creer(b) {
    const code = clean(b.guest_code, 20).toUpperCase();
    if (!/^[A-Z0-9]{4,12}$/.test(code)) throw new Err(400, 'Soirée introuvable');
    const ev = await one(`events?guest_code=eq.${code}&select=id,title,request_policy,guests_open_from,guests_open_to,payments_enabled,price_simple_cents,price_priority_cents`);
    if (!ev) throw new Err(404, 'Soirée introuvable');
    if (ev.request_policy === 'refus') throw new Err(409, 'Les demandes ne sont pas ouvertes pour cette soirée');
    const now = Date.now();
    if (!ev.guests_open_from || now < Date.parse(ev.guests_open_from) || now > Date.parse(ev.guests_open_to)) throw new Err(409, 'Les demandes sont fermées pour le moment');
    if (!ev.payments_enabled) throw new Err(409, 'Les demandes de cette soirée sont gratuites : rechargez la page');
    const title = clean(b.title, 200);
    if (!title) throw new Err(400, 'Titre invalide');
    const priority = !!b.priority, amount = priority ? ev.price_priority_cents : ev.price_simple_cents;
    const trackId = b.source === 'spotify' && /^[A-Za-z0-9]{22}$/.test(b.track_id || '') ? b.track_id : null;
    const [row] = await adm('song_requests', { method: 'POST', body: JSON.stringify({
      event_id: ev.id, title, artist: clean(b.artist, 200), guest_name: clean(b.guest_name, 60),
      spotify_track_id: trackId,
      track_url: /^https:\/\/(open\.spotify\.com|www\.deezer\.com)\//.test(b.track_url || '') ? clean(b.track_url, 300) : null,
      cover_url: /^https:\/\//.test(b.cover_url || '') ? clean(b.cover_url, 500) : null,
      track_source: ['spotify', 'deezer'].includes(b.source) ? b.source : null,
      priority, amount_cents: amount, payment_status: 'en_cours',
    }) });
    const pi = await stripe('/payment_intents', {
      amount, currency: 'eur', capture_method: 'manual',
      automatic_payment_methods: { enabled: true },
      description: `Demande ${priority ? 'prioritaire' : 'de titre'} – ${title}`.slice(0, 250),
      metadata: { request_id: row.id, event: ev.title.slice(0, 100) },
    });
    await patch(`song_requests?id=eq.${row.id}`, { payment_intent_id: pi.id });
    return { request_id: row.id, client_secret: pi.client_secret, amount_cents: amount };
  },
  // Après la saisie de la carte : on vérifie auprès de Stripe que la réservation est bien faite
  async confirmer(b) {
    if (!isUuid(b.request_id)) throw new Err(400, 'Demande invalide');
    const r = await one(`song_requests?id=eq.${b.request_id}&select=id,payment_intent_id,payment_status`);
    if (!r?.payment_intent_id) throw new Err(404, 'Demande introuvable');
    const pi = await stripe(`/payment_intents/${r.payment_intent_id}`);
    if (pi.metadata?.request_id !== r.id) throw new Err(400, 'Paiement incohérent');
    if (pi.status === 'requires_capture' && r.payment_status === 'en_cours') await patch(`song_requests?id=eq.${r.id}`, { payment_status: 'autorise' });
    return { ok: pi.status === 'requires_capture' || pi.status === 'succeeded', status: pi.status };
  },
  // Le DJ accepte : la carte est débitée
  async encaisser(b, req) {
    await requireDJ(req);
    if (!isUuid(b.request_id)) throw new Err(400, 'Demande invalide');
    const r = await one(`song_requests?id=eq.${b.request_id}&select=id,payment_intent_id,payment_status`);
    if (!r?.payment_intent_id) throw new Err(404, 'Demande payante introuvable');
    let pi = await stripe(`/payment_intents/${r.payment_intent_id}`);
    if (pi.status === 'requires_capture') pi = await stripe(`/payment_intents/${pi.id}/capture`, {});
    if (pi.status !== 'succeeded') {
      await patch(`song_requests?id=eq.${r.id}`, { payment_status: 'echec' });
      throw new Err(409, 'Le paiement n’a pas pu être encaissé (réservation expirée ou annulée)');
    }
    await patch(`song_requests?id=eq.${r.id}`, { payment_status: 'debite', status: 'accepte' });
    return { ok: true };
  },
  // ---- Apple Pay / Google Pay : état (et enregistrement si besoin) du domaine du site auprès de Stripe
  async apple_pay(b) {
    if (!okSite(b.site)) throw new Err(400, 'Domaine non autorisé');
    const host = new URL(b.site).host;
    let list = await stripe(`/payment_method_domains?domain_name=${encodeURIComponent(host)}`);
    let d = list.data?.[0];
    if (!d) d = await stripe('/payment_method_domains', { domain_name: host });
    else if (d.apple_pay?.status !== 'active') d = await stripe(`/payment_method_domains/${d.id}/validate`, {});
    const cfg = await stripe('/payment_method_configurations?is_default=true').catch(() => null);
    const c = cfg?.data?.[0];
    return { domain: d.domain_name, enabled: d.enabled, livemode: d.livemode, apple_pay: d.apple_pay, google_pay: d.google_pay,
      config: c ? { apple_pay: c.apple_pay?.display_preference?.value, google_pay: c.google_pay?.display_preference?.value, card: c.card?.display_preference?.value } : null };
  },
  // ---- Devis : envoi au client par e-mail (DJ)
  async devis_envoyer(b, req) {
    await requireDJ(req);
    if (!isUuid(b.quote_id)) throw new Err(400, 'Devis invalide');
    const q = await one(`quotes?id=eq.${b.quote_id}&select=id,number,status,data,total_cents,public_token`);
    if (!q) throw new Err(404, 'Devis introuvable');
    if (q.status === 'signe') throw new Err(409, 'Ce devis est déjà signé');
    const site = okSite(b.site) ? b.site : 'https://myevent-belanim.netlify.app';
    const c = q.data?.client || {}, e = q.data?.essentiel || {};
    const to = String(c.email || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) throw new Err(400, 'E-mail du client invalide');
    const link = `${site}/#/devis/${q.public_token}`;
    const salut = c.civilite === 'Madame' ? 'Madame' : c.civilite === 'Monsieur' ? 'Monsieur' : 'Madame, Monsieur';
    const date = e.date ? new Date(e.date + 'T12:00:00').toLocaleDateString('fr-FR') : '';
    const dep = q.data?.deposit_pct ?? 30;
    const subject = `Votre devis BELANIM.FR N° ${q.number} – ${e.type || 'Événement'} du ${date}`;
    const text = `${salut},\n\nVeuillez trouver ci-dessous le lien vers ma meilleure proposition pour votre ${String(e.type || 'événement').toLowerCase()} du ${date}${e.lieu ? ' (' + e.lieu + ')' : ''}, d’un montant de ${euroTxt(q.total_cents)} (hors options).\n\nConsulter, choisir vos options et signer en ligne :\n${link}\n\nVous pouvez aussi l’imprimer, le signer avec la mention « Bon pour accord » et me le renvoyer.\n\nImportant : votre date n’est réservée qu’à réception de l’acompte de ${dep} %, à régler de préférence par virement (sans frais), ou par carte directement depuis le lien. Le règlement en espèces est aussi accepté, sur rendez-vous à convenir. Ce devis est valable 15 jours.\n\nJe reste à votre disposition pour toute question.\n\nChristophe Bellanger\nBELANIM.FR – 06 31 40 53 61 – contact@belanim.fr`;
    const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#111;max-width:560px">
      <p>${htmlEsc(salut)},</p>
      <p>Veuillez trouver ci-dessous ma meilleure proposition pour votre ${htmlEsc(String(e.type || 'événement').toLowerCase())} du <b>${htmlEsc(date)}</b>${e.lieu ? ' (' + htmlEsc(e.lieu) + ')' : ''}, d’un montant de <b>${euroTxt(q.total_cents)}</b> (hors options).</p>
      <p style="margin:24px 0"><a href="${link}" style="background:#df0f23;color:#fff;padding:14px 22px;border-radius:8px;text-decoration:none;font-weight:bold">Voir et signer mon devis N° ${htmlEsc(q.number)}</a></p>
      <p>Vous pouvez aussi l’imprimer, le signer avec la mention « Bon pour accord » et me le renvoyer.</p>
      <p style="border-left:4px solid #df0f23;padding-left:10px"><b>Important : votre date n’est réservée qu’à réception de l’acompte de ${dep} %</b>, à régler de préférence par virement (sans frais), ou par carte directement depuis le lien. Le règlement en espèces est aussi accepté, sur rendez-vous à convenir. Ce devis est valable 15 jours.</p>
      <p>Je reste à votre disposition pour toute question.</p>
      <p>Christophe Bellanger<br><b>BELANIM.FR</b> – 06 31 40 53 61 – contact@belanim.fr</p></div>`;
    if (!SMTP.pass) return { fallback: true, subject, text };
    await sendMail({ to, subject, text, html });
    await patch(`quotes?id=eq.${q.id}`, { status: 'envoye', sent_at: new Date().toISOString() });
    return { ok: true };
  },
  // ---- Acompte du devis par carte (débit immédiat)
  async acompte_creer(b) {
    const token = clean(b.token, 80);
    if (!/^[a-f0-9]{20,64}$/.test(token)) throw new Err(400, 'Devis introuvable');
    const q = await one(`quotes?public_token=eq.${token}&select=id,number,status,deposit_cents,deposit_status,deposit_payment_intent`);
    if (!q) throw new Err(404, 'Devis introuvable');
    if (q.status !== 'signe') throw new Err(409, 'Signez d’abord le devis');
    if (q.deposit_status === 'paye' || q.deposit_status === 'virement') throw new Err(409, 'L’acompte est déjà réglé');
    if (!(q.deposit_cents >= 50)) throw new Err(409, 'Pas d’acompte à régler pour ce devis');
    // Réutiliser le paiement en cours s'il est encore utilisable
    if (q.deposit_payment_intent) {
      const old = await stripe(`/payment_intents/${q.deposit_payment_intent}`);
      if (old.amount === q.deposit_cents && ['requires_payment_method', 'requires_confirmation', 'requires_action'].includes(old.status)) return { client_secret: old.client_secret, amount_cents: old.amount };
    }
    const pi = await stripe('/payment_intents', {
      amount: q.deposit_cents, currency: 'eur', automatic_payment_methods: { enabled: true },
      description: `Acompte devis N° ${q.number}`, metadata: { quote_id: q.id, kind: 'acompte' },
    });
    await patch(`quotes?id=eq.${q.id}`, { deposit_payment_intent: pi.id, deposit_status: 'en_cours' });
    return { client_secret: pi.client_secret, amount_cents: q.deposit_cents };
  },
  async acompte_confirmer(b) {
    const token = clean(b.token, 80);
    if (!/^[a-f0-9]{20,64}$/.test(token)) throw new Err(400, 'Devis introuvable');
    const q = await one(`quotes?public_token=eq.${token}&select=id,deposit_payment_intent,deposit_status`);
    if (!q?.deposit_payment_intent) throw new Err(404, 'Paiement introuvable');
    if (q.deposit_status === 'paye') return { ok: true };
    const pi = await stripe(`/payment_intents/${q.deposit_payment_intent}`);
    if (pi.metadata?.quote_id !== q.id) throw new Err(400, 'Paiement incohérent');
    if (pi.status === 'succeeded') { await patch(`quotes?id=eq.${q.id}`, { deposit_status: 'paye', deposit_paid_at: new Date().toISOString() }); return { ok: true }; }
    return { ok: false, status: pi.status };
  },
  // Le DJ refuse : la réservation est annulée, l'invité n'est pas débité
  async annuler(b, req) {
    await requireDJ(req);
    if (!isUuid(b.request_id)) throw new Err(400, 'Demande invalide');
    const r = await one(`song_requests?id=eq.${b.request_id}&select=id,payment_intent_id,payment_status`);
    if (!r?.payment_intent_id) throw new Err(404, 'Demande payante introuvable');
    const pi = await stripe(`/payment_intents/${r.payment_intent_id}`);
    if (pi.status === 'succeeded') throw new Err(409, 'Ce titre a déjà été encaissé : remboursez-le depuis Stripe si besoin');
    if (pi.status !== 'canceled') await stripe(`/payment_intents/${pi.id}/cancel`, {});
    await patch(`song_requests?id=eq.${r.id}`, { payment_status: 'annule', status: 'refuse' });
    return { ok: true };
  },
};

export default async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'Méthode non autorisée' });
  if (!STRIPE || !SB_SECRET) return json(500, { error: 'Paiement pas encore configuré' });
  let b;
  try { b = await req.json(); } catch { return json(400, { error: 'Requête invalide' }); }
  const fn = actions[b.action];
  if (!fn) return json(400, { error: 'Action inconnue' });
  try { return json(200, await fn(b, req)); }
  catch (e) { console.error(e); return json(e.status || 500, { error: e.status ? e.message : 'Erreur, réessayez', ...(process.env.CONTEXT && process.env.CONTEXT !== 'production' ? { detail: String(e.message).replace(/sb_secret_\w+|sk_(test|live)_\w+/g, '***').slice(0, 300) } : {}) }); }
};
