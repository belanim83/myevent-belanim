// My Event by BELANIM.FR — demandes de titres payantes (Stripe)
// POST /.netlify/functions/paiement  { action, ... }
//  - creer, confirmer : page invités (sans compte)
//  - encaisser, annuler : espace DJ (en-tête Authorization: Bearer <jeton Supabase du DJ>)
// Principe : la carte de l'invité est seulement réservée ; elle est débitée si le DJ accepte
// le titre, et la réservation est annulée s'il le refuse.
import { SUPABASE_URL, SUPABASE_KEY } from '../../js/config.js';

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
  catch (e) { console.error(e); return json(e.status || 500, { error: e.status ? e.message : 'Erreur, réessayez' }); }
};
