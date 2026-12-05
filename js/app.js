// My Event by BELANIM.FR — application web (version 0.1)
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_KEY, STRIPE_PK } from './config.js';
import { SECTIONS, SECTION_BY_ID, STATUS, isFilled, sectionProgress } from './fields.js';
import { DJ, CATALOGUE, EVENT_TYPES, SOURCES, CIVILITES, NOTES, CGV, newQuoteData, withComputed, quoteTotal, quoteLines, hoursBetween, euro, frDate, objet, quoteName, quoteDocument } from './devis.js';

const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
const $app = document.getElementById('app');
const S = { user: null, profile: null, event: null, events: [], channel: null };

// ---------------------------------------------------------------- outils
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const go = (path) => { location.hash = path; };
function toast(msg, err = false) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.className = 'toast show' + (err ? ' err' : '');
  clearTimeout(toast._t); toast._t = setTimeout(() => { t.className = 'toast'; }, 3200);
}
function fail(e) { console.error(e); toast(e?.message || 'Une erreur est survenue', true); }
const fmtDate = (d) => d ? new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '';
const fmtShort = (d) => d ? new Date(d + 'T12:00:00').toLocaleDateString('fr-FR') : '';
const fmtDT = (d) => new Date(d).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
function daysLeft(d) {
  const t = new Date(); t.setHours(0, 0, 0, 0);
  return Math.round((new Date(d + 'T00:00:00') - t) / 86400000);
}
const jLabel = (n) => n > 0 ? `J-${n}` : n === 0 ? 'Jour J' : `J+${-n}`;
// Adresse réelle du site (netlify.app aujourd'hui, myevent.belanim.fr une fois le domaine branché)
const SITE = location.origin;
const guestUrl = (ev) => `${SITE}/i/${ev.guest_code}`;

const ICONS = {
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
  file: '<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4"/><path d="M9 13h6M9 17h6"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  doc: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h5"/>',
  truck: '<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="1.6"/><circle cx="17" cy="18" r="1.6"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  qr: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM18 18h3v3h-3z"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  up: '<path d="M6 15l6-6 6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  send: '<path d="M4 12l16-8-6 16-3-7z"/>',
  out: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
  check: '<path d="M5 12l5 5L20 7"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
};
const ic = (n, s = 22, c = 'currentColor') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;
const badge = (st) => `<span class="badge ${STATUS[st].cls}">${st === 'valide' ? ic('check', 11) : ''}${STATUS[st].label}</span>`;
const top = (title, back, extra = '') => `<header class="top">${back ? `<a class="back" href="#${back}" aria-label="Retour">${ic('back')}</a>` : ''}<h1 class="t">${title}</h1>${extra}</header>`;
const lockNote = (txt = 'Verrouillé par BELANIM.FR') => `<div class="lock">${ic('lock', 12)} ${txt}</div>`;
const wordmark = () => `<span class="wordmark">BELANIM<i>.</i>FR</span>`;

function nav(active) {
  const items = [['/home', 'home', 'Accueil'], ['/fiche', 'file', 'Ma fiche'], ['/echanges', 'chat', 'Échanges'], ['/documents', 'doc', 'Documents']];
  return `<nav class="tabs" aria-label="Navigation">${items.map(([h, i, l]) => `<a class="tab${l === active ? ' on' : ''}" href="#${h}">${ic(i)}<span>${l}</span></a>`).join('')}</nav>`;
}
// Barre du bas fixe : menus (et/ou zone de message) + bande noire réservée au badge « Powered by Netlify »
const dock = (inner) => `<div class="dock">${inner}<div class="dock-foot" aria-hidden="true">L’efficacité pour votre soirée</div></div>`;
const tabs = (active) => dock(nav(active));
function render(html) { $app.innerHTML = html; window.scrollTo(0, 0); }
function stopRealtime() { if (S.channel) { sb.removeChannel(S.channel); S.channel = null; } }

// ---------------------------------------------------------------- session
async function loadSession() {
  const { data: { session } } = await sb.auth.getSession();
  S.user = session?.user || null;
  S.profile = null; S.event = null; S.events = [];
  if (!S.user) return;
  const { data: prof, error } = await sb.from('profiles').select('*').eq('id', S.user.id).maybeSingle();
  if (error) throw new Error('Profil illisible : ' + error.message);
  S.profile = prof;
  if (prof?.role !== 'dj') {
    const { data: evs } = await sb.from('events').select('*').order('event_date', { ascending: true });
    S.events = evs || [];
    let saved = null;
    try { saved = localStorage.getItem(CUR_KEY); } catch (e) { /* stockage indisponible */ }
    // Événement choisi précédemment, sinon le prochain à venir, sinon le plus récent
    S.event = S.events.find(e => e.id === saved)
      || S.events.find(e => daysLeft(e.event_date) >= 0)
      || S.events[S.events.length - 1] || null;
  }
}
const CUR_KEY = 'myevent.current';
function chooseEvent(id) {
  S.event = S.events.find(e => e.id === id) || S.event;
  try { localStorage.setItem(CUR_KEY, id); } catch (e) { /* stockage indisponible */ }
}
async function refreshEvent() {
  if (!S.event) return;
  const { data } = await sb.from('events').select('*').eq('id', S.event.id).maybeSingle();
  if (data) S.event = data;
}
const isDJ = () => S.profile?.role === 'dj';

// ---------------------------------------------------------------- routeur
const routes = [
  [/^\/i\/([A-Za-z0-9]+)$/, viewGuest, 'public'],
  [/^\/devis\/([a-f0-9]{20,64})$/, viewQuoteClient, 'public'],
  [/^\/login$/, viewLogin, 'public'],
  [/^\/code$/, viewCode, 'client0'],
  [/^\/evenements$/, viewMyEvents, 'client'],
  [/^\/home$/, viewHome, 'client'],
  [/^\/fiche$/, viewFiche, 'client'],
  [/^\/s\/(\w+)$/, (id) => viewSection(S.event, id, false), 'client'],
  [/^\/echanges$/, () => viewMessages(S.event, false), 'client'],
  [/^\/documents$/, () => viewDocuments(S.event, false), 'client'],
  [/^\/invites$/, () => viewGuestsInfo(S.event, false), 'client'],
  [/^\/dj$/, viewDJ, 'dj'],
  [/^\/dj\/new$/, viewDJNew, 'dj'],
  [/^\/dj\/spotify\?(.*)$/, viewSpotifyReturn, 'dj'],
  [/^\/dj\/e\/([\w-]+)$/, viewDJEvent, 'dj'],
  [/^\/dj\/e\/([\w-]+)\/s\/(\w+)$/, async (id, s) => viewSection(await getEvent(id), s, true), 'dj'],
  [/^\/dj\/e\/([\w-]+)\/echanges$/, async (id) => viewMessages(await getEvent(id), true), 'dj'],
  [/^\/dj\/e\/([\w-]+)\/documents$/, async (id) => viewDocuments(await getEvent(id), true), 'dj'],
  [/^\/dj\/e\/([\w-]+)\/invites$/, async (id) => viewGuestsInfo(await getEvent(id), true), 'dj'],
  [/^\/dj\/e\/([\w-]+)\/devis(?:\/(\d))?$/, viewQuoteEditor, 'dj'],
  [/^\/dj\/archives$/, viewDJArchives, 'dj'],
  [/^\/dj\/devis$/, viewQuoteRegister, 'dj'],
];
async function getEvent(id) {
  const { data, error } = await sb.from('events').select('*').eq('id', id).single();
  if (error) throw error;
  return data;
}
function homeFor() { return !S.user ? '/login' : isDJ() ? '/dj' : S.event ? '/home' : '/code'; }

async function router() {
  stopRealtime();
  const path = (location.hash || '#/').slice(1) || '/';
  for (const [re, fn, access] of routes) {
    const m = path.match(re);
    if (!m) continue;
    if (access !== 'public') {
      if (!S.user) return go('/login');
      if (access === 'dj' && !isDJ()) return go(homeFor());
      if (access === 'client' && (isDJ() || !S.event)) return go(homeFor());
      if (access === 'client0' && isDJ()) return go('/dj');
    }
    try { await fn(...m.slice(1)); } catch (e) { fail(e); }
    return;
  }
  go(homeFor());
}

// ---------------------------------------------------------------- connexion
function viewLogin() {
  if (S.user) return go(homeFor());
  render(`<main class="main" style="padding-top: 48px">
    <div style="text-align: center"><div class="eq" aria-hidden="true"><span style="height:14px"></span><span style="height:26px"></span><span style="height:34px"></span><span style="height:22px"></span><span style="height:30px"></span><span style="height:16px"></span></div>
    <div class="t" style="font-size: 46px; font-weight: 700; line-height: 1; margin-top: 10px">My Event</div>
    <div class="small" style="letter-spacing: 2px; margin-top: 6px">by ${wordmark()}</div></div>
    <p class="muted" style="text-align: center; margin: 18px 0 8px">Votre espace pour préparer votre événement avec votre DJ, pas à pas.</p>
    <form id="f1" class="card" style="display: flex; flex-direction: column; gap: 14px">
      <div><label class="lbl" for="email">Votre adresse e-mail</label><input id="email" class="fld" type="email" autocomplete="email" required placeholder="vous@exemple.fr"></div>
      <button class="btn" type="submit">Recevoir mon code de connexion</button>
    </form>
    <form id="f2" class="card" style="display: none; flex-direction: column; gap: 14px">
      <p class="muted">Un code à 6 chiffres vient de vous être envoyé par e-mail. Pensez à vérifier vos indésirables.</p>
      <div><label class="lbl" for="otp">Code reçu par e-mail</label><input id="otp" class="fld" inputmode="numeric" autocomplete="one-time-code" maxlength="8" required placeholder="123456"></div>
      <button class="btn" type="submit">Me connecter</button>
      <button class="btn ghost" type="button" id="again">Changer d’adresse</button>
    </form>
  </main>`);
  let email = '';
  const f1 = document.getElementById('f1'), f2 = document.getElementById('f2');
  f1.onsubmit = async (e) => {
    e.preventDefault();
    email = document.getElementById('email').value.trim().toLowerCase();
    const b = f1.querySelector('button'); b.disabled = true;
    const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: location.origin + '/' } });
    b.disabled = false;
    if (error) return fail(error);
    f1.style.display = 'none'; f2.style.display = 'flex'; document.getElementById('otp').focus();
  };
  f2.onsubmit = async (e) => {
    e.preventDefault();
    const token = document.getElementById('otp').value.trim();
    const b = f2.querySelector('button'); b.disabled = true;
    const { error } = await sb.auth.verifyOtp({ email, token, type: 'email' });
    b.disabled = false;
    if (error) return toast('Code incorrect ou expiré', true);
    await loadSession(); go(homeFor());
  };
  document.getElementById('again').onclick = () => { f2.style.display = 'none'; f1.style.display = 'flex'; };
}

async function logout() { await sb.auth.signOut(); await loadSession(); go('/login'); }

function viewCode() {
  const adding = S.events.length > 0;
  render(`${top(adding ? 'Ajouter un événement' : 'Mon événement', adding ? '/evenements' : '')}<main class="main">
    <p class="muted">${adding ? 'Vous préparez un autre événement avec BELANIM.FR ? Saisissez son code d’accès : il s’ajoutera à votre compte.' : 'Saisissez le code d’accès envoyé par BELANIM.FR pour retrouver votre événement.'}</p>
    <form id="f" class="card" style="display: flex; flex-direction: column; gap: 14px">
      <div><label class="lbl" for="code">Code d’accès</label><input id="code" class="fld" required placeholder="ABCD-EFGH" autocapitalize="characters" style="text-transform: uppercase; letter-spacing: 2px"></div>
      <button class="btn" type="submit">Accéder à mon événement</button>
    </form>
    <button class="btn ghost" id="lo">${ic('out', 18)} Se déconnecter</button>
  </main>`);
  document.getElementById('f').onsubmit = async (e) => {
    e.preventDefault();
    const { data: newId, error } = await sb.rpc('claim_event', { p_code: document.getElementById('code').value });
    if (error) return toast('Code invalide ou déjà utilisé', true);
    await loadSession(); if (newId) chooseEvent(newId);
    toast(adding ? 'Événement ajouté !' : 'Bienvenue !'); go('/home');
  };
  document.getElementById('lo').onclick = logout;
}

// ---------------------------------------------------------------- client : mes événements
async function viewMyEvents() {
  await loadSession();
  const item = (e) => {
    const d = daysLeft(e.event_date), cur = e.id === S.event?.id;
    return `<li><button type="button" class="card row" data-ev="${e.id}" style="width: 100%; text-align: left; gap: 12px; cursor: pointer; color: inherit; font: inherit${cur ? '; border-color: var(--rouge)' : ''}">
      <span style="flex: 1"><b>${esc(e.title)}</b><br><span class="small">${esc(e.event_type)} · ${fmtShort(e.event_date)}${e.venue ? ' · ' + esc(e.venue) : ''}</span></span>
      ${cur ? `<span class="badge ok">${ic('check', 11)}Affiché</span>` : `<span class="small">${jLabel(d)}</span>`}</button></li>`;
  };
  render(`${top('Mes événements', '/home')}<main class="main">
    <ul class="list">${S.events.map(item).join('')}</ul>
    <a class="btn ghost" href="#/code">${ic('plus', 18)} Ajouter un événement</a>
  </main>`);
  $app.querySelectorAll('[data-ev]').forEach(b => b.onclick = () => { chooseEvent(b.dataset.ev); go('/home'); });
}

// ---------------------------------------------------------------- client : accueil
async function loadSections(evId) {
  const { data, error } = await sb.from('event_sections').select('*').eq('event_id', evId);
  if (error) throw error;
  return Object.fromEntries(data.map(r => [r.section, r]));
}
function overall(secs) {
  let n = 0, f = 0;
  for (const s of SECTIONS) { const p = sectionProgress(s.id, secs[s.id]?.data); n += p.n; f += p.filled; }
  return n ? Math.round(100 * f / n) : 0;
}

async function viewHome() {
  await refreshEvent();
  const ev = S.event, secs = await loadSections(ev.id), pct = overall(secs);
  const d = daysLeft(ev.event_date);
  const todo = SECTIONS.filter(s => secs[s.id]?.status === 'a_remplir').map(s => s.title);
  const { count: unread } = await sb.from('messages').select('id', { count: 'exact', head: true }).eq('event_id', ev.id).eq('author_role', 'dj');
  const news = await clientNews(ev, secs);
  const newFor = (k) => news.filter(n => n.key === k).length;
  const dot = (k) => newFor(k) ? '<span class="newdot">Nouveau</span>' : '';
  render(`<header class="top" style="justify-content: space-between"><div><div class="small">Bonjour</div><h1 class="t">${esc(ev.title)}</h1>
      <a href="#/evenements" class="small" style="color: var(--or); text-decoration: none">${S.events.length > 1 ? `Mes événements (${S.events.length}) · changer ›` : 'Ajouter un autre événement ›'}</a></div>
      <div class="row" style="gap: 2px"><button class="back notif" id="nt" aria-label="${news.length ? news.length + ' nouveauté' + (news.length > 1 ? 's' : '') + ' depuis votre dernière visite' : 'Aucune nouveauté'}">${ic('mail')}${news.length ? `<span class="notif-n">${news.length > 9 ? '9+' : news.length}</span>` : ''}</button><button class="back" id="lo" aria-label="Se déconnecter">${ic('out')}</button></div></header>
    <main class="main">
      ${news.length ? `<button class="card notice" id="ntb" style="text-align: left; cursor: pointer; color: inherit; font: inherit; width: 100%">${ic('mail', 20, 'var(--rouge)')}<span><b>${news.length} nouveauté${news.length > 1 ? 's' : ''} depuis votre dernière visite</b><br><span class="small">${esc(news.slice(0, 2).map(n => n.text).join(' · '))}${news.length > 2 ? '…' : ''}</span></span></button>` : ''}
      <section class="card hero"><div style="font-size: 13px; font-weight: 500">${esc(ev.event_type)} · ${fmtDate(ev.event_date)}</div>
        <div class="row" style="align-items: baseline; margin-top: 4px"><span class="big">${jLabel(d)}</span>${d > 0 ? '<span>avant le grand jour</span>' : ''}</div>
        ${ev.venue ? `<div style="font-size: 13px; margin-top: 6px">${esc(ev.venue)}</div>` : ''}</section>
      <section class="card"><div class="row" style="justify-content: space-between; font-weight: 600; font-size: 14px"><span>Votre fiche est complétée à</span><span>${pct} %</span></div>
        <div class="bar"><i style="width: ${pct}%"></i></div>
        <p class="muted" style="font-size: 13px; margin-top: 12px">${todo.length ? `Reste à compléter : <strong style="color: var(--or)">${todo.join(', ')}</strong>.` : 'Toutes les rubriques ont été envoyées. Merci !'}</p></section>
      <h2 class="t">Préparer ma soirée</h2>
      <div class="grid2">
        ${SECTIONS.map(s => `<a class="card tile" href="#/s/${s.id}">${dot('s_' + s.id)}${ic(s.icon, 24, 'var(--rouge)')}<b>${s.title}</b>${s.id === 'animations' && ev.material_locked ? `<span class="badge ok">${ic('lock', 11)}Verrouillé</span>` : badge(secs[s.id]?.status || 'a_remplir')}</a>`).join('')}
        <a class="card tile" href="#/invites">${ic('qr', 24, 'var(--rouge)')}<b>Demandes des invités</b><span class="badge ok">QR code</span></a>
        <a class="card tile" href="#/echanges">${dot('msg')}${ic('chat', 24, 'var(--rouge)')}<b>Échanges</b><span class="badge ok">${unread || 0} message${unread > 1 ? 's' : ''} du DJ</span></a>
      </div>
    </main>${tabs('Accueil')}`);
  document.getElementById('lo').onclick = logout;
  const openNews = () => showNews(ev, news);
  document.getElementById('nt').onclick = openNews;
  const ntb = document.getElementById('ntb'); if (ntb) ntb.onclick = openNews;
}

async function viewFiche() {
  const secs = await loadSections(S.event.id);
  render(`${top('Ma fiche', '/home')}<main class="main"><ul class="list">
    ${SECTIONS.map(s => { const p = sectionProgress(s.id, secs[s.id]?.data); return `<li><a class="card row" href="#/s/${s.id}" style="text-decoration: none; gap: 12px">${ic(s.icon, 24, 'var(--rouge)')}<span style="flex: 1"><b>${s.title}</b><br><span class="small">${p.filled}/${p.n} renseigné${p.filled > 1 ? 's' : ''}</span></span>${badge(secs[s.id]?.status || 'a_remplir')}</a></li>`; }).join('')}
  </ul></main>${tabs('Ma fiche')}`);
}


// ---------------------------------------------------------------- nouveautés côté client (depuis la dernière visite)
// Mémorisé sur l'appareil : dernière date vue pour chaque zone (messages, rubriques, documents, devis)
const seenKey = (id) => 'myevent.seen.' + id;
function seenGet(id) { try { return JSON.parse(localStorage.getItem(seenKey(id)) || 'null'); } catch (e) { return null; } }
function seenSet(id, patch) {
  try {
    const cur = seenGet(id) || {};
    for (const [k, v] of Object.entries(patch)) if (v && (!cur[k] || v > cur[k])) cur[k] = v;
    localStorage.setItem(seenKey(id), JSON.stringify(cur));
  } catch (e) { /* stockage indisponible */ }
}
async function clientNews(ev, secs) {
  const [{ data: msgs }, { data: docs }] = await Promise.all([
    sb.from('messages').select('created_at, author_role, body').eq('event_id', ev.id).neq('author_role', 'client').order('created_at'),
    sb.from('documents').select('created_at, title').eq('event_id', ev.id).order('created_at'),
  ]);
  const seen = seenGet(ev.id);
  if (!seen || seen.msg === undefined) {
    // première visite sur cet appareil : on part d'aujourd'hui
    const base = { ...(seen || {}), msg: msgs?.at(-1)?.created_at || '0', docs: docs?.at(-1)?.created_at || '0', sign: ev.quote_signed_at || '0' };
    for (const s of SECTIONS) base['s_' + s.id] ||= secs[s.id]?.updated_at || '0';
    try { localStorage.setItem(seenKey(ev.id), JSON.stringify(base)); } catch (e) { /* stockage indisponible */ }
    return [];
  }
  const news = [];
  const newMsgs = (msgs || []).filter(m => m.created_at > (seen.msg || ''));
  if (newMsgs.length) news.push({ key: 'msg', href: '#/echanges', icon: 'chat', at: newMsgs.at(-1).created_at,
    text: newMsgs.length > 1 ? `${newMsgs.length} nouveaux messages de BELANIM.FR` : `Nouveau message : « ${newMsgs[0].body.slice(0, 60)}${newMsgs[0].body.length > 60 ? '…' : ''} »` });
  for (const s of SECTIONS) {
    const r = secs[s.id];
    if (r?.updated_at && r.updated_at > (seen['s_' + s.id] || '')) {
      const what = r.status === 'valide' ? 'validée par BELANIM.FR' : r.status === 'a_remplir' ? 'rouverte, vous pouvez la modifier' : 'mise à jour par BELANIM.FR';
      news.push({ key: 's_' + s.id, href: '#/s/' + s.id, icon: s.icon, at: r.updated_at, text: `${s.title} : rubrique ${what}` });
    }
  }
  const newDocs = (docs || []).filter(d => d.created_at > (seen.docs || ''));
  if (newDocs.length) news.push({ key: 'docs', href: '#/documents', icon: 'doc', at: newDocs.at(-1).created_at, text: newDocs.length > 1 ? `${newDocs.length} nouveaux documents` : `Nouveau document : ${newDocs[0].title}` });
  if (ev.quote_signed_at && ev.quote_signed_at > (seen.sign || '')) news.push({ key: 'sign', href: '#/s/animations', icon: 'lock', at: ev.quote_signed_at, text: 'Devis signé : votre matériel est réservé et verrouillé' });
  return news.sort((a, b) => b.at.localeCompare(a.at));
}
function showNews(ev, news) {
  const box = document.createElement('div');
  box.className = 'modal';
  box.innerHTML = `<div class="card modal-card" role="dialog" aria-modal="true" aria-labelledby="ntitle">
    <b id="ntitle" class="t" style="font-size: 18px">Nouveautés</b>
    ${news.length ? `<ul class="list">${news.map((n, i) => `<li><a class="card row" href="${n.href}" data-n="${i}" style="gap: 10px; text-decoration: none; padding: 10px 12px">${ic(n.icon, 20, 'var(--rouge)')}<span style="flex: 1; font-size: 14px">${esc(n.text)}<br><span class="small">${fmtDT(n.at)}</span></span></a></li>`).join('')}</ul>
      <button class="btn ghost" id="nall">Tout marquer comme lu</button>` : '<p class="muted">Rien de nouveau depuis votre dernière visite.</p>'}
    <button class="btn ghost" id="nclose">Fermer</button></div>`;
  document.body.appendChild(box);
  const close = () => box.remove();
  box.querySelector('#nclose').onclick = close;
  box.onclick = (e) => { if (e.target === box) close(); };
  box.querySelectorAll('[data-n]').forEach(a => a.onclick = () => { const n = news[+a.dataset.n]; if (n.key === 'sign') seenSet(ev.id, { sign: n.at }); close(); });
  const all = box.querySelector('#nall');
  if (all) all.onclick = () => { const p = {}; for (const n of news) p[n.key] = n.at; seenSet(ev.id, p); close(); viewHome(); };
}

// ---------------------------------------------------------------- rubrique (client et DJ)
function fieldHTML(f, v, ro, dj, locked) {
  const id = 'f_' + f.key;
  const dis = ro ? ' disabled' : '';
  const lockBox = dj ? `<label class="small row" style="margin-top: 6px; gap: 6px; cursor: pointer"><input type="checkbox" data-lock="${f.key}"${locked ? ' checked' : ''}> Verrouiller ce champ pour le client</label>` : (locked ? lockNote() : '');
  let inner = '';
  switch (f.type) {
    case 'textarea': inner = `<label class="lbl" for="${id}">${f.label}</label><textarea id="${id}" class="fld" data-k="${f.key}"${dis}>${esc(v)}</textarea>`; break;
    case 'choice': case 'multi': {
      const t = f.type === 'choice' ? 'radio' : 'checkbox';
      const vals = Array.isArray(v) ? v : (v ? [v] : []);
      inner = `<fieldset style="border: 0; margin: 0; padding: 0"><legend class="lbl">${f.label}</legend><div class="chips">${f.options.map(o => `<label class="chip"><input type="${t}" name="${id}" value="${esc(o)}" data-k="${f.key}" data-t="${f.type}"${vals.includes(o) ? ' checked' : ''}${dis}>${esc(o)}</label>`).join('')}</div></fieldset>`;
      break;
    }
    case 'toggle': inner = `<label class="card switch"><span>${f.label}</span><input type="checkbox" data-k="${f.key}" data-t="toggle"${v ? ' checked' : ''}${dis}></label>`; break;
    case 'songs': {
      const list = Array.isArray(v) ? v : [];
      inner = `<div class="lbl">${f.label}</div><ul class="list" data-songs="${f.key}">${list.map((s, i) => `<li class="item-row"><label class="sr" for="${id}_${i}">Titre ${i + 1}</label><input id="${id}_${i}" class="fld" value="${esc(s)}" placeholder="Titre – Artiste" data-song="${f.key}"${dis}>${ro ? '' : `<button type="button" class="icon-btn" data-del-song="${f.key}" data-i="${i}" aria-label="Supprimer">${ic('x', 18)}</button>`}</li>`).join('')}</ul>
        ${ro || (f.max && list.length >= f.max) ? '' : `<div data-search-song="${f.key}" style="margin-top: 8px"></div><button type="button" class="small" data-add-song="${f.key}" style="background: none; border: 0; color: var(--or); text-decoration: underline; cursor: pointer; padding: 0; margin-top: 6px">Pas trouvé ? Saisir le titre à la main</button>`}`;
      break;
    }
    case 'timeline': {
      const list = Array.isArray(v) ? v : [];
      inner = `<ol class="list">${list.map((m, i) => `<li class="card moment" data-moment="${i}">
          <div><label class="lbl" for="mh${i}">Heure</label><input id="mh${i}" class="fld" type="time" value="${esc(m.heure)}" data-mk="heure"${dis}></div>
          <div><label class="lbl" for="mm${i}">Moment</label><input id="mm${i}" class="fld" value="${esc(m.moment)}" placeholder="Ex. : entrée des mariés" data-mk="moment"${dis}></div>
          <div class="full"><label class="lbl" for="mz${i}">Musique / notes</label><input id="mz${i}" class="fld" value="${esc(m.musique)}" placeholder="${ro ? '' : 'Tapez un titre ou un artiste, ou une consigne…'}" autocomplete="off" data-mk="musique"${dis}></div>
          ${ro ? '' : `<div class="full row" style="justify-content: flex-end"><button type="button" class="icon-btn" data-mv="${i}" data-dir="-1" aria-label="Monter">${ic('up', 18)}</button><button type="button" class="icon-btn" data-mv="${i}" data-dir="1" aria-label="Descendre">${ic('down', 18)}</button><button type="button" class="icon-btn" data-del-m="${i}" aria-label="Supprimer ce moment">${ic('x', 18)}</button></div>`}
        </li>`).join('')}</ol>
        ${ro ? '' : `<button type="button" class="btn ghost" data-add-m>${ic('plus', 18)} Ajouter un moment</button>`}`;
      break;
    }
    default: inner = `<label class="lbl" for="${id}">${f.label}</label><input id="${id}" class="fld" type="${f.type}" value="${esc(v)}" data-k="${f.key}"${f.type === 'number' ? ' min="0" inputmode="numeric"' : ''}${dis}>`;
  }
  return `<div data-field="${f.key}">${inner}${lockBox}</div>`;
}

function collect(form, def, draft) {
  for (const f of def.fields) {
    const box = form.querySelector(`[data-field="${f.key}"]`);
    if (!box) continue;
    if (f.type === 'choice') { const c = box.querySelector('input:checked'); draft[f.key] = c ? c.value : ''; }
    else if (f.type === 'multi') draft[f.key] = [...box.querySelectorAll('input:checked')].map(i => i.value);
    else if (f.type === 'toggle') draft[f.key] = box.querySelector('input[data-t="toggle"]').checked;
    else if (f.type === 'songs') draft[f.key] = [...box.querySelectorAll('[data-song]')].map(i => i.value.trim());
    else if (f.type === 'timeline') draft[f.key] = [...box.querySelectorAll('[data-moment]')].map(li => ({ heure: li.querySelector('[data-mk="heure"]').value, moment: li.querySelector('[data-mk="moment"]').value.trim(), musique: li.querySelector('[data-mk="musique"]').value.trim() }));
    else { const el = box.querySelector('[data-k]'); draft[f.key] = f.type === 'number' ? (el.value === '' ? '' : Number(el.value)) : el.value.trim(); }
  }
  return draft;
}

async function viewSection(ev, sectionId, dj) {
  const def = SECTION_BY_ID[sectionId];
  if (!def || !ev) return go(homeFor());
  const { data: row, error } = await sb.from('event_sections').select('*').eq('event_id', ev.id).eq('section', sectionId).single();
  if (error) throw error;
  if (!dj) seenSet(ev.id, { ['s_' + sectionId]: row.updated_at });
  let draft = structuredClone(row.data || {});
  let locks = new Set(row.locked_fields || []);
  const base = dj ? `/dj/e/${ev.id}` : '';
  const materialLocked = sectionId === 'animations' && ev.material_locked;

  const draw = () => {
    const ro = (f) => !dj && (row.status === 'valide' || locks.has(f.key) || (f.material && ev.material_locked));
    const clean = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) && def.fields.find(f => f.key === k)?.type === 'songs' ? v.filter(Boolean) : v]));
    render(`${top(def.title, dj ? base : '/home', badge(row.status))}<main class="main">
      ${dj ? `<p class="muted">Fiche de <strong style="color: #fff">${esc(ev.title)}</strong> · ${fmtShort(ev.event_date)}</p>` : `<p class="muted">${def.intro}</p>`}
      ${!dj && row.status === 'valide' ? `<div class="card notice">${ic('lock', 20, 'var(--or)')}<span><strong>Rubrique validée par BELANIM.FR.</strong><br>Pour un changement, écrivez-nous dans Échanges.</span></div>` : ''}
      ${materialLocked && !dj ? `<div class="card notice">${ic('lock', 20, 'var(--or)')}<span><strong>Matériel verrouillé.</strong><br>Votre devis est signé. Toute modification du matériel entraîne un devis modifié à signer.</span></div>` : ''}
      ${materialLocked && dj ? `<div class="card notice">${ic('lock', 20, 'var(--or)')}<span>Le matériel est verrouillé pour le client (devis signé).</span></div>` : ''}
      <form id="form" style="display: flex; flex-direction: column; gap: 14px">
        ${def.fields.map(f => fieldHTML(f, draft[f.key], ro(f), dj, locks.has(f.key) || (!dj && f.material && ev.material_locked))).join('')}
        ${dj ? `<button class="btn" type="submit">Enregistrer</button>
              <div class="grid2"><button type="button" class="btn ${row.status === 'valide' ? 'ghost' : ''}" id="validate"${row.status === 'valide' ? ' disabled' : ''}>${ic('check', 18)} Valider</button><button type="button" class="btn ghost" id="reopen"${row.status === 'a_remplir' ? ' disabled' : ''}>Rouvrir</button></div>`
            : row.status === 'valide' ? '' : `<button class="btn ghost" type="submit">Enregistrer</button><button class="btn" type="button" id="sendv">Envoyer pour validation</button>`}
      </form>
      ${materialLocked && !dj ? `<form id="matreq" class="card" style="display: flex; flex-direction: column; gap: 10px"><label class="lbl" for="mr">Demander une modification du matériel</label><textarea id="mr" class="fld" required placeholder="Ex. : ajouter le vidéoprojecteur pour la projection de photos"></textarea><button class="btn ghost">Envoyer la demande</button><span class="small">BELANIM.FR vous enverra un devis modifié. Le changement s’applique après sa signature.</span></form>` : ''}
    </main>${dj ? '' : tabs('Ma fiche')}`);

    const form = document.getElementById('form');
    const sync = () => collect(form, def, draft);
    form.querySelectorAll('[data-add-song]').forEach(b => b.onclick = () => { sync(); (draft[b.dataset.addSong] ||= []).push(''); draw(); });
    form.querySelectorAll('[data-search-song]').forEach(box => trackSearch(box, (t) => { sync(); (draft[box.dataset.searchSong] ||= []).push(t.artist ? `${t.title} – ${t.artist}` : t.title); draw(); }, 'Rechercher un titre ou un artiste'));
    form.querySelectorAll('[data-mk="musique"]:not([disabled])').forEach(suggestTracks);
    form.querySelectorAll('[data-del-song]').forEach(b => b.onclick = () => { sync(); draft[b.dataset.delSong].splice(+b.dataset.i, 1); draw(); });
    form.querySelectorAll('[data-add-m]').forEach(b => b.onclick = () => { sync(); (draft.moments ||= []).push({ heure: '', moment: '', musique: '' }); draw(); });
    form.querySelectorAll('[data-del-m]').forEach(b => b.onclick = () => { sync(); draft.moments.splice(+b.dataset.delM, 1); draw(); });
    form.querySelectorAll('[data-mv]').forEach(b => b.onclick = () => {
      sync(); const i = +b.dataset.mv, j = i + +b.dataset.dir, m = draft.moments;
      if (j < 0 || j >= m.length) return; [m[i], m[j]] = [m[j], m[i]]; draw();
    });
    form.querySelectorAll('[data-lock]').forEach(c => c.onchange = () => { c.checked ? locks.add(c.dataset.lock) : locks.delete(c.dataset.lock); });

    const save = async (status) => {
      sync();
      const patch = { data: clean(draft) };
      if (dj) patch.locked_fields = [...locks];
      if (status) patch.status = status;
      const { data, error } = await sb.from('event_sections').update(patch).eq('event_id', ev.id).eq('section', sectionId).select().single();
      if (error) { fail(error); return false; }
      Object.assign(row, data); if (!dj) seenSet(ev.id, { ['s_' + sectionId]: data.updated_at }); draft = structuredClone(data.data); locks = new Set(data.locked_fields);
      return true;
    };
    form.onsubmit = async (e) => { e.preventDefault(); if (await save()) { toast('Enregistré'); draw(); } };
    const sendv = document.getElementById('sendv');
    if (sendv) sendv.onclick = async () => {
      if (await save('envoye')) {
        await sb.from('messages').insert({ event_id: ev.id, author_id: S.user.id, author_role: 'client', body: `J’ai envoyé « ${def.title} » pour validation.` });
        toast('Envoyé à BELANIM.FR'); go('/home');
      }
    };
    const v = document.getElementById('validate');
    if (v) v.onclick = async () => {
      if (await save('valide')) {
        await sb.from('messages').insert({ event_id: ev.id, author_id: S.user.id, author_role: 'dj', body: `J’ai validé « ${def.title} ».` });
        toast('Rubrique validée'); draw();
      }
    };
    const r = document.getElementById('reopen');
    if (r) r.onclick = async () => { if (await save('a_remplir')) { toast('Rubrique rouverte au client'); draw(); } };
    const mr = document.getElementById('matreq');
    if (mr) mr.onsubmit = async (e) => {
      e.preventDefault();
      const body = document.getElementById('mr').value.trim();
      const { error } = await sb.from('material_requests').insert({ event_id: ev.id, body });
      if (error) return fail(error);
      await sb.from('messages').insert({ event_id: ev.id, author_id: S.user.id, author_role: 'client', body: `Demande de modification du matériel : ${body}` });
      toast('Demande envoyée'); document.getElementById('mr').value = '';
    };
  };
  draw();
}

// ---------------------------------------------------------------- échanges
async function viewMessages(ev, dj) {
  const draw = async () => {
    const { data: msgs, error } = await sb.from('messages').select('*').eq('event_id', ev.id).order('created_at');
    if (error) throw error;
    const me = dj ? 'dj' : 'client';
    const list = document.getElementById('msgs');
    const html = msgs.length ? msgs.map(m => m.author_role === 'systeme'
      ? `<div class="msg sys">${esc(m.body)} · ${fmtDT(m.created_at)}</div>`
      : `<div class="msg ${m.author_role === me ? 'me' : 'them'}"><div class="small" style="margin-bottom: 4px">${m.author_role === 'dj' ? 'BELANIM.FR' : (dj ? esc(ev.title) : 'Vous')} · ${fmtDT(m.created_at)}</div><div class="bubble">${esc(m.body)}</div></div>`).join('')
      : '<p class="muted" style="text-align: center">Aucun message pour le moment.</p>';
    if (list) { list.innerHTML = html; window.scrollTo(0, document.body.scrollHeight); }
    if (!dj && msgs.length) seenSet(ev.id, { msg: msgs[msgs.length - 1].created_at });
  };
  render(`${top('Échanges', dj ? `/dj/e/${ev.id}` : '/home')}<main class="main">
    <p class="small" style="text-align: center">Chaque échange est daté et conservé : c’est la main courante de votre événement.</p>
    <div id="msgs" class="msgs"></div></main>
    ${dock(`<form id="send" class="composer"><label for="body" class="sr">Votre message</label><textarea id="body" class="fld" rows="1" required placeholder="${dj ? 'Écrire au client…' : 'Écrire à BELANIM.FR…'}" style="min-height: 48px; resize: none"></textarea><button class="btn" style="width: 52px; padding: 0" aria-label="Envoyer">${ic('send', 20)}</button></form>${dj ? '' : nav('Échanges')}`)}`);
  await draw();
  document.getElementById('send').onsubmit = async (e) => {
    e.preventDefault();
    const t = document.getElementById('body');
    const body = t.value.trim(); if (!body) return;
    const { error } = await sb.from('messages').insert({ event_id: ev.id, author_id: S.user.id, author_role: dj ? 'dj' : 'client', body });
    if (error) return fail(error);
    t.value = ''; draw();
  };
  S.channel = sb.channel('msg-' + ev.id).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `event_id=eq.${ev.id}` }, () => draw()).subscribe();
}

// ---------------------------------------------------------------- documents (v0.1 : liste)
async function viewDocuments(ev, dj) {
  const { data: docs, error } = await sb.from('documents').select('*').eq('event_id', ev.id).order('created_at');
  if (error) throw error;
  if (!dj && docs.length) seenSet(ev.id, { docs: docs.map(d => d.created_at).sort().pop() });
  const lab = { a_signer: ['todo', 'À signer'], signe: ['ok', 'Signé'], paye: ['ok', 'Payé'], a_venir: ['wait', 'À venir'], info: ['ok', 'Info'] };
  render(`${top('Documents', dj ? `/dj/e/${ev.id}` : '/home')}<main class="main">
    <p class="muted">Devis, contrat et factures de votre événement.</p>
    ${docs.length ? `<ul class="list">${docs.map(d => `<li class="card row" style="gap: 12px">${ic('doc', 26, 'var(--rouge)')}<span style="flex: 1"><b>${esc(d.title)}</b><br><span class="badge ${lab[d.status][0]}">${lab[d.status][1]}</span></span></li>`).join('')}</ul>`
      : `<div class="card"><p class="muted">Vos documents apparaîtront ici dès que BELANIM.FR les aura déposés.</p></div>`}
    ${dj ? `<p class="small">Le dépôt de fichiers (PDF) arrive dans la prochaine version.</p>` : ''}
  </main>${dj ? '' : tabs('Documents')}`);
}

// ---------------------------------------------------------------- QR code invités
async function drawQR(el, text) {
  try {
    const QR = (await import('https://esm.sh/qrcode@1.5.4')).default;
    el.innerHTML = `<img alt="QR code des demandes invités" src="${await QR.toDataURL(text, { margin: 1, width: 440, color: { dark: '#000000', light: '#ffffff' } })}">`;
  } catch (e) { console.warn(e); el.innerHTML = '<p class="small" style="color:#000">QR indisponible : utilisez le lien.</p>'; }
}
// Affiche « Flashez-moi » : aperçu, enregistrement (image) et impression
async function showPoster(ev, url, format) {
  toast('Création de l’affiche…');
  try {
    const { makePoster } = await import('./affiche.js');
    const cv = await makePoster({ url, title: ev.title, format, sub: ev.votes_enabled === false ? 'Le DJ reçoit votre demande en direct !' : 'Et votez pour les demandes des autres !' });
    const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
    const name = `Affiche QR ${format === 'a4' ? 'A4' : 'ecran'} - ${ev.title}`.replace(/[^\p{L}\p{N} ._-]/gu, '').trim() + '.png';
    const file = new File([blob], name, { type: 'image/png' });
    const href = URL.createObjectURL(blob);
    const box = document.createElement('div');
    box.className = 'modal';
    box.innerHTML = `<div class="card modal-card" style="max-width: 640px">
      <b class="t" style="font-size: 18px">Affiche ${format === 'a4' ? 'A4' : 'écran 16:9'}</b>
      <img src="${href}" alt="Aperçu de l’affiche" style="width: 100%; border-radius: 6px; max-height: 60vh; object-fit: contain; background: #000">
      <div class="grid2">${navigator.canShare?.({ files: [file] }) ? '<button class="btn" id="pshare">Enregistrer / partager</button>' : `<a class="btn" href="${href}" download="${esc(name)}">Télécharger</a>`}<button class="btn ghost" id="pprint">Imprimer</button></div>
      <button class="btn ghost" id="pclose">Fermer</button></div>`;
    document.body.appendChild(box);
    const close = () => { box.remove(); URL.revokeObjectURL(href); };
    box.querySelector('#pclose').onclick = close;
    box.onclick = (e) => { if (e.target === box) close(); };
    const sh = box.querySelector('#pshare');
    if (sh) sh.onclick = () => navigator.share({ files: [file], title: name }).catch(() => {});
    box.querySelector('#pprint').onclick = () => {
      const w = window.open('', '_blank');
      if (!w) return toast('Autorisez les fenêtres pour imprimer, ou enregistrez l’image', true);
      w.document.write(`<!doctype html><title>${esc(name)}</title><style>@page{size:${format === 'a4' ? 'A4 portrait' : 'A4 landscape'};margin:0}html,body{margin:0;background:#000}img{width:100%;height:100vh;object-fit:contain;display:block}</style><img src="${cv.toDataURL('image/png')}" onload="setTimeout(()=>print(),300)">`);
      w.document.close();
    };
  } catch (e) { fail(e); }
}
async function viewGuestsInfo(ev, dj) {
  const url = guestUrl(ev);
  const win = ev.guests_open_from ? `du ${fmtDT(ev.guests_open_from)} au ${fmtDT(ev.guests_open_to)}` : 'le jour J (horaires à fixer par BELANIM.FR)';
  const pol = { refus: 'pas de demandes', accord: 'demandes acceptées', conditions: 'accord sous conditions' }[ev.request_policy];
  render(`${top('Invités', dj ? `/dj/e/${ev.id}` : '/home')}<main class="main">
    <section class="card" style="display: flex; flex-direction: column; gap: 12px; text-align: center">
      <div class="qr" id="qr"></div>
      <div class="t" style="font-size: 18px">QR code unique de votre soirée</div>
      <div class="code">${esc(url)}</div>
      <p class="muted" style="font-size: 13px">Vos invités scannent ce code pour proposer des titres. Actif ${win}. Règle : <strong style="color: #fff">${pol}</strong>${ev.request_conditions ? ` (${esc(ev.request_conditions)})` : ''}.</p>
      <button class="btn ghost" id="copy">Copier le lien</button>
      <div class="lbl" style="margin: 6px 0 0">Affiche « Flashez-moi » avec ce QR code</div>
      <div class="grid2"><button class="btn sm" id="aff_ecran" style="width: 100%">Écran 16:9</button><button class="btn sm" id="aff_a4" style="width: 100%">A4 à imprimer</button></div>
    </section>
    ${dj ? '<div id="reqs"></div>' : ''}
  </main>${dj ? '' : tabs('')}`);
  drawQR(document.getElementById('qr'), url);
  document.getElementById('copy').onclick = () => navigator.clipboard.writeText(url).then(() => toast('Lien copié'));
  document.getElementById('aff_ecran').onclick = () => showPoster(ev, url, 'ecran');
  document.getElementById('aff_a4').onclick = () => showPoster(ev, url, 'a4');
  if (dj) {
    const load = async () => {
      const { data: all } = await sb.from('song_requests').select('*').eq('event_id', ev.id).order('created_at', { ascending: false });
      // Une demande payante n'apparaît qu'une fois la carte réservée. En attente : prioritaires, puis payées, puis le reste.
      const rank = (r) => r.status !== 'en_attente' ? 3 : r.priority ? 0 : r.amount_cents ? 1 : 2;
      const score = (r) => (r.likes || 0) - (r.dislikes || 0);
      const data = (all || []).filter(r => r.payment_status !== 'en_cours').sort((a, b) => rank(a) - rank(b) || (a.status === 'en_attente' ? score(b) - score(a) : 0));
      const cashed = data.filter(r => r.payment_status === 'debite').reduce((t, r) => t + (r.amount_cents || 0), 0);
      const payLabel = (r) => !r.amount_cents ? 'Demande gratuite' : ({ autorise: `💳 ${euros(r.amount_cents)} réservés`, debite: `💳 ${euros(r.amount_cents)} encaissés`, annule: `Réservation de ${euros(r.amount_cents)} annulée`, echec: `⚠️ Paiement de ${euros(r.amount_cents)} non encaissé` }[r.payment_status] || '');
      const lab = { en_attente: ['wait', 'En attente'], accepte: ['ok', 'Accepté'], refuse: ['todo', 'Refusé'], joue: ['ok', 'Joué'] };
      const addToPlaylist = async (id) => {
        try { const r = await spotifyCall('ajouter', { request_id: id }); ev.spotify_playlist_id = r.playlist_id; toast(r.created ? 'Playlist de la soirée créée, titre ajouté' : 'Titre ajouté à la playlist'); }
        catch (e) { toast(e.message, true); }
      };
      document.getElementById('reqs').innerHTML = `${ev.spotify_playlist_id ? `<a class="btn ghost" target="_blank" rel="noopener" href="https://open.spotify.com/playlist/${esc(ev.spotify_playlist_id)}">${ic('music', 18)} Ouvrir la playlist de la soirée</a>` : ''}<h2 class="t">Demandes reçues (${data.length})</h2>${cashed ? `<p class="muted">Encaissé ce soir : <b style="color: #fff">${euros(cashed)}</b></p>` : ''}<ul class="list">${data.map(r => `<li class="card" style="display: flex; flex-direction: column; gap: 8px${r.priority && r.status === 'en_attente' ? '; border-color: var(--or)' : ''}">${r.priority ? `<span class="badge wait" style="align-self: flex-start">Prioritaire</span>` : ''}<span class="row" style="gap: 10px">${trackLine({ title: r.title, artist: r.artist, cover: r.cover_url })}<span class="badge ${lab[r.status][0]}">${lab[r.status][1]}</span></span><span class="small">${r.likes || r.dislikes ? `<b style="color: #fff">👍 ${r.likes || 0} · 👎 ${r.dislikes || 0}</b> · ` : ''}${r.guest_name ? 'Par ' + esc(r.guest_name) + ' · ' : ''}${fmtDT(r.created_at)}${r.in_playlist ? ' · <span style="color: var(--or)">✓ dans la playlist</span>' : ''}${payLabel(r) ? `<br><span style="color: #fff">${payLabel(r)}</span>` : ''}</span>
        ${r.status === 'accepte' && r.spotify_track_id && !r.in_playlist ? `<button class="btn sm" data-pl="${r.id}" style="width: 100%">${ic('plus', 16)} Ajouter à la playlist de la soirée</button>` : ''}
        <span class="row"><button class="btn sm" data-st="accepte" data-id="${r.id}">Accepter</button><button class="btn sm ghost" data-st="refuse" data-id="${r.id}">Refuser</button><button class="btn sm ghost" data-st="joue" data-id="${r.id}">Joué</button></span><a class="btn sm ghost" style="width: 100%" target="_blank" rel="noopener" href="${r.spotify_track_id ? `https://open.spotify.com/track/${esc(r.spotify_track_id)}` : `https://open.spotify.com/search/${encodeURIComponent((r.title + ' ' + (r.artist || '')).trim())}`}">${ic('music', 16)} ${r.spotify_track_id ? 'Ouvrir le titre dans Spotify' : 'Chercher dans Spotify'}</a></li>`).join('')}</ul>`;
      document.querySelectorAll('[data-st]').forEach(b => b.onclick = async () => {
        const r = data.find(x => x.id === b.dataset.id);
        const reserved = r?.payment_status === 'autorise';
        b.disabled = true;
        try {
          // Demande payée : accepter = encaisser, refuser = annuler la réservation
          if (reserved && b.dataset.st === 'accepte') { await payDJ('encaisser', r.id); toast(`${euros(r.amount_cents)} encaissés`); }
          else if (reserved && b.dataset.st === 'refuse') { await payDJ('annuler', r.id); toast('Refusé : la carte de l’invité n’est pas débitée'); }
          else await sb.from('song_requests').update({ status: b.dataset.st }).eq('id', b.dataset.id);
        } catch (e) { toast(e.message, true); b.disabled = false; return load(); }
        if (b.dataset.st === 'accepte' && r?.spotify_track_id && !r.in_playlist) await addToPlaylist(r.id);
        load();
      });
      document.querySelectorAll('[data-pl]').forEach(b => b.onclick = async () => { b.disabled = true; await addToPlaylist(b.dataset.pl); load(); });
    };
    await load();
    S.channel = sb.channel('req-' + ev.id).on('postgres_changes', { event: '*', schema: 'public', table: 'song_requests', filter: `event_id=eq.${ev.id}` }, () => load()).subscribe();
  }
}

// ---------------------------------------------------------------- recherche de titres (Spotify, secours Deezer)
const trackLine = (t) => `${t.cover ? `<img src="${esc(t.cover)}" alt="" width="44" height="44" style="border-radius: 4px; flex: none; object-fit: cover">` : `<span style="width: 44px; height: 44px; flex: none; display: flex; align-items: center; justify-content: center; border: 1px solid var(--bord-2); border-radius: 4px">${ic('music', 18)}</span>`}
  <span style="flex: 1; min-width: 0"><b style="display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap">${esc(t.title)}</b><span class="small" style="display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap">${esc(t.artist)}</span></span>`;
// Place un champ de recherche dans « box ». onPick(titre) est appelé au choix d'un résultat.
function trackSearch(box, onPick, placeholder = 'Titre, artiste ou lien Spotify') {
  const uid = 'ts' + Math.random().toString(36).slice(2, 8);
  box.innerHTML = `<label class="sr" for="${uid}">Rechercher un titre</label><input id="${uid}" class="fld" type="search" autocomplete="off" placeholder="${placeholder}" maxlength="200">
    <ul class="list" style="margin-top: 8px" aria-live="polite"></ul>`;
  const inp = box.querySelector('input'), ul = box.querySelector('ul');
  let timer, seq = 0, results = [];
  const show = (html) => { ul.innerHTML = html; };
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });
  inp.addEventListener('input', () => {
    clearTimeout(timer);
    const q = inp.value.trim();
    if (q.length < 2) return show('');
    timer = setTimeout(async () => {
      const my = ++seq;
      show('<li class="small">Recherche…</li>');
      try {
        const r = await fetch('/.netlify/functions/recherche?q=' + encodeURIComponent(q));
        const j = await r.json();
        if (my !== seq) return;
        if (!r.ok) throw new Error(j.error);
        results = j.results || [];
        show(results.length ? results.map((t, i) => `<li><button type="button" class="card row" data-pick="${i}" style="width: 100%; gap: 10px; padding: 8px; text-align: left; cursor: pointer; color: inherit; font: inherit">${trackLine(t)}</button></li>`).join('')
          : '<li class="small">Aucun résultat. Essayez avec le titre et l’artiste.</li>');
        ul.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { const t = results[+b.dataset.pick]; inp.value = ''; show(''); onPick(t); });
      } catch (e) { if (my === seq) show('<li class="small">Recherche indisponible pour le moment.</li>'); }
    }, 350);
  });
  return inp;
}

// Suggestions Spotify sous un champ texte libre (ex. « Musique / notes » du déroulé) :
// on peut choisir un titre proposé ou garder son texte (consigne, ambiance…).
function suggestTracks(inp) {
  const ul = document.createElement('ul');
  ul.className = 'list suggest';
  ul.setAttribute('aria-live', 'polite');
  inp.after(ul);
  let timer, seq = 0, results = [];
  const hide = () => { seq++; clearTimeout(timer); ul.innerHTML = ''; };
  inp.addEventListener('input', () => {
    clearTimeout(timer);
    const q = inp.value.trim();
    if (q.length < 2) { ul.innerHTML = ''; return; }
    timer = setTimeout(async () => {
      const my = ++seq;
      try {
        const r = await fetch('/.netlify/functions/recherche?q=' + encodeURIComponent(q));
        const j = await r.json();
        if (my !== seq || document.activeElement !== inp) return;
        if (!r.ok) throw new Error(j.error);
        results = (j.results || []).slice(0, 5);
        ul.innerHTML = results.map((t, i) => `<li><button type="button" class="card row" data-pick="${i}" style="width: 100%; gap: 10px; padding: 6px 8px; text-align: left; cursor: pointer; color: inherit; font: inherit">${trackLine(t)}</button></li>`).join('');
        ul.querySelectorAll('[data-pick]').forEach(btn => {
          btn.onmousedown = (e) => e.preventDefault(); // garde le clavier ouvert le temps du choix
          btn.onclick = () => { const t = results[+btn.dataset.pick]; inp.value = t.artist ? `${t.title} – ${t.artist}` : t.title; hide(); };
        });
      } catch (e) { if (my === seq) ul.innerHTML = ''; }
    }, 350);
  });
  inp.addEventListener('blur', () => setTimeout(hide, 250));
}

// Page publique des invités (sans compte)
const euros = (c) => (c / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
let stripeLib = null;
async function loadStripe() {
  if (stripeLib) return stripeLib;
  if (!STRIPE_PK) throw new Error('Paiement pas encore configuré');
  if (!window.Stripe) await new Promise((ok, ko) => { const sc = document.createElement('script'); sc.src = 'https://js.stripe.com/v3/'; sc.onload = ok; sc.onerror = () => ko(new Error('Paiement indisponible : vérifiez votre connexion')); document.head.appendChild(sc); });
  stripeLib = window.Stripe(STRIPE_PK, { locale: 'fr' });
  return stripeLib;
}
async function payCall(action, body) {
  const r = await fetch('/.netlify/functions/paiement', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...body }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Paiement indisponible');
  return j;
}


// Votes des invités : liste des titres en attente avec 👍 / 👎 (un vote par téléphone, modifiable)
async function drawVotes(code) {
  const box = document.getElementById('votes');
  if (!box) return;
  const { data, error } = await sb.rpc('guest_requests', { p_guest_code: code, p_device_id: deviceId() });
  if (error || !document.body.contains(box)) return;
  box.innerHTML = `<h2 class="t">Titres en attente : votez !</h2>
    ${data.length ? `<p class="small" style="margin: 0">👍 pour faire remonter un titre chez le DJ, 👎 s’il ne vous plaît pas. Touchez à nouveau pour retirer votre vote.</p>
    <ul class="list">${data.map(r => `<li class="card row" style="gap: 10px; padding: 8px 10px">${trackLine({ title: r.title, artist: r.artist, cover: r.cover_url })}
      <button type="button" class="vote${r.my_vote === 1 ? ' on' : ''}" data-v="1" data-id="${r.id}" aria-label="J’aime ${esc(r.title)}" aria-pressed="${r.my_vote === 1}">👍 <span>${r.likes}</span></button>
      <button type="button" class="vote down${r.my_vote === -1 ? ' on' : ''}" data-v="-1" data-id="${r.id}" aria-label="J’aime pas ${esc(r.title)}" aria-pressed="${r.my_vote === -1}">👎 <span>${r.dislikes}</span></button></li>`).join('')}</ul>`
      : '<p class="small" style="margin: 0">Aucun titre en attente pour le moment. Soyez le premier à en proposer un !</p>'}`;
  box.querySelectorAll('[data-v]').forEach(b => b.onclick = async () => {
    const mine = data.find(r => r.id === b.dataset.id)?.my_vote;
    const val = Number(b.dataset.v) === mine ? 0 : Number(b.dataset.v);
    box.querySelectorAll(`[data-id="${b.dataset.id}"]`).forEach(x => { x.disabled = true; });
    const { error: e } = await sb.rpc('vote_song', { p_guest_code: code, p_request_id: b.dataset.id, p_device_id: deviceId(), p_value: val });
    if (e) toast(e.message, true);
    drawVotes(code);
  });
  clearTimeout(drawVotes._t);
  drawVotes._t = setTimeout(() => { if (document.body.contains(box)) drawVotes(code); }, 20000);
}

// Identifiant anonyme du téléphone (une demande gratuite par téléphone et par soirée)
function deviceId() {
  let id = null;
  try { id = localStorage.getItem('myevent.device'); } catch (e) { /* stockage indisponible */ }
  if (!id || !/^[A-Za-z0-9-]{16,64}$/.test(id)) {
    id = crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2, '0')).join('');
    try { localStorage.setItem('myevent.device', id); } catch (e) { /* stockage indisponible */ }
  }
  return id;
}

async function viewGuest(code) {
  const { data: infoRows } = await sb.rpc('guest_event_info', { p_guest_code: code });
  const info = infoRows?.[0] || null;
  const paid = !!info?.payments_enabled;
  // Demandes gratuites : réglage de la soirée (avant la mise à jour de la base : gratuites si non payantes)
  const free = info ? (info.free_requests_enabled ?? !paid) : true;
  const freeUsed = (() => { try { return localStorage.getItem('myevent.free.' + code) === '1'; } catch (e) { return false; } })();
  const offerFree = free && !freeUsed;
  const conds = `<details class="small" style="margin: 0"><summary style="cursor: pointer; color: var(--or)">Conditions des demandes</summary>
    <ul style="margin: 8px 0 0; padding-left: 18px; display: flex; flex-direction: column; gap: 4px">
      <li>Le DJ reste <b>libre d’accepter ou de refuser</b> toute demande, gratuite ou payante (style de la soirée, horaires, consignes des organisateurs…).</li>
      ${info?.request_conditions ? `<li>Pour cette soirée : ${esc(info.request_conditions)}</li>` : ''}
      ${free ? '<li><b>Demande gratuite</b> : une seule par téléphone et par soirée.</li>' : ''}
      ${paid ? `<li><b>Demande payante</b> : votre carte est seulement <b>réservée</b>. Vous n’êtes débité que si le DJ accepte le titre. En cas de refus, ou sans réponse avant la fin de la soirée, rien n’est débité (la réservation disparaît de votre compte sous quelques jours selon votre banque).</li>
      <li><b>Demande prioritaire</b> : placée en tête de la liste du DJ, sans garantie d’heure de passage.</li>
      <li>Une demande acceptée est débitée et n’est pas remboursable, le titre étant joué dès que possible pendant la soirée.</li>
      <li>Paiement sécurisé par Stripe. Vendeur : BELANIM.FR.</li>` : ''}
    </ul></details>`;
  const opt = (v, title, sub, price, on) => `<label class="card switch" style="padding: 12px"><span><b>${title}</b><br><span class="small">${sub}</span></span><span class="row" style="gap: 8px"><b>${price}</b><input type="radio" name="prio" value="${v}"${on ? ' checked' : ''}></span></label>`;
  const formules = (offerFree ? 1 : 0) + (paid ? 2 : 0);
  // Retour d'un moyen de paiement qui a ouvert une autre page
  let pending = null;
  try { pending = sessionStorage.getItem('myevent.pay'); sessionStorage.removeItem('myevent.pay'); } catch (e) { /* stockage indisponible */ }
  if (pending) payCall('confirmer', { request_id: pending }).then(r => toast(r.ok ? 'Demande envoyée au DJ, merci !' : 'Le paiement n’a pas abouti', !r.ok)).catch(e => toast(e.message, true));

  render(`<main class="main" style="padding-top: 40px">
    <div style="text-align: center">${wordmark()}<div class="t" style="font-size: 34px; font-weight: 700; margin-top: 10px">Une envie de titre ?</div>
    <p class="muted">Proposez une chanson au DJ. Il fera de son mieux pour la placer au bon moment !</p></div>
    <form id="g" class="card" style="display: flex; flex-direction: column; gap: 14px">
      <div><div class="lbl">Votre titre</div><div id="pick"></div></div>
      <div id="manual" style="display: none; flex-direction: column; gap: 14px">
        <div><label class="lbl" for="ti">Titre</label><input id="ti" class="fld" maxlength="200"></div>
        <div><label class="lbl" for="ar">Artiste</label><input id="ar" class="fld" maxlength="200"></div>
      </div>
      <button type="button" class="small" id="tgl" style="background: none; border: 0; color: var(--or); text-decoration: underline; cursor: pointer; align-self: flex-start; padding: 0">Je ne trouve pas mon titre : le saisir à la main</button>
      <div><label class="lbl" for="pr">Votre prénom (facultatif)</label><input id="pr" class="fld" maxlength="60"></div>
      ${formules > 1 ? `<fieldset style="border: 0; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px"><legend class="lbl">Votre demande</legend>
        ${offerFree ? opt('free', 'Demande gratuite', 'Une par téléphone. Le DJ la place s’il le peut', 'Gratuit', true) : ''}
        ${paid ? opt('0', 'Demande simple', 'Le DJ la place quand il peut', euros(info.price_simple_cents), !offerFree) + opt('1', 'Demande prioritaire', 'En tête de liste chez le DJ', euros(info.price_priority_cents), false) : ''}
      </fieldset>` : ''}
      ${free && freeUsed && paid ? '<p class="small" style="margin: 0">Vous avez déjà utilisé votre demande gratuite pour cette soirée.</p>' : ''}
      ${formules ? `<label class="small row" style="gap: 8px; align-items: flex-start; cursor: pointer"><input type="checkbox" id="cgv" required style="margin-top: 3px"> <span>${paid ? 'J’accepte les conditions ci-dessous. Le DJ choisit les titres qu’il passe : <b>si votre demande payante est refusée, vous ne serez évidemment pas débité.</b>' : 'J’accepte les conditions ci-dessous : le DJ choisit les titres qu’il passe et peut refuser une demande.'}</span></label>
      <button class="btn" id="send">${offerFree ? 'Envoyer au DJ' : 'Continuer vers le paiement'}</button>
      ${conds}` : `<div class="card notice"><span>${free ? 'Vous avez déjà utilisé votre demande gratuite pour cette soirée. Merci !' : 'Les demandes ne sont pas ouvertes pour cette soirée.'}</span></div>`}
    </form>
    <section id="pay" class="card" style="display: none; flex-direction: column; gap: 14px"></section>
    ${info?.votes_enabled ? `<section id="votes" style="display: flex; flex-direction: column; gap: 10px"></section>` : ''}
    <p class="small" style="text-align: center">Les demandes ne sont actives que pendant la soirée.</p>
  </main>`);
  const manual = document.getElementById('manual'), pickBox = document.getElementById('pick'), form = document.getElementById('g'), pay = document.getElementById('pay');
  let chosen = null;
  const drawPick = () => {
    if (chosen) {
      pickBox.innerHTML = `<div class="card row" style="gap: 10px; padding: 8px; border-color: var(--rouge)">${trackLine(chosen)}<button type="button" class="icon-btn" id="unpick" aria-label="Changer de titre">${ic('x', 18)}</button></div>`;
      document.getElementById('unpick').onclick = () => { chosen = null; drawPick(); };
    } else trackSearch(pickBox, (t) => { chosen = t; drawPick(); });
  };
  drawPick();
  if (info?.votes_enabled) drawVotes(code);
  const choice = () => formules > 1 ? form.querySelector('input[name="prio"]:checked')?.value : (offerFree ? 'free' : '0');
  const sendBtn = document.getElementById('send');
  form.querySelectorAll('input[name="prio"]').forEach(r => r.onchange = () => { sendBtn.textContent = choice() === 'free' ? 'Envoyer au DJ' : 'Continuer vers le paiement'; });
  const reset = () => { chosen = null; drawPick(); document.getElementById('ti').value = ''; document.getElementById('ar').value = ''; pay.style.display = 'none'; pay.innerHTML = ''; form.style.display = 'flex'; };
  document.getElementById('tgl').onclick = (e) => {
    const on = manual.style.display === 'none';
    manual.style.display = on ? 'flex' : 'none';
    e.target.textContent = on ? 'Revenir à la recherche' : 'Je ne trouve pas mon titre : le saisir à la main';
    pickBox.parentElement.style.display = on ? 'none' : '';
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const isManual = manual.style.display !== 'none';
    const t = isManual ? { title: document.getElementById('ti').value.trim(), artist: document.getElementById('ar').value.trim() } : chosen;
    if (!t || !t.title) return toast(isManual ? 'Indiquez le titre' : 'Choisissez un titre dans la liste', true);
    const b = document.getElementById('send'); b.disabled = true;
    const guest_name = document.getElementById('pr').value;
    if (choice() === 'free') {
      const { error } = await sb.rpc('submit_song_request', {
        p_guest_code: code, p_title: t.title, p_artist: t.artist || '', p_guest_name: guest_name,
        p_track_id: t.id || null, p_track_url: t.url || null, p_cover_url: t.cover || null, p_source: t.source || null,
        p_device_id: deviceId(),
      });
      b.disabled = false;
      if (error) { if (/déjà utilisé/.test(error.message)) { try { localStorage.setItem('myevent.free.' + code, '1'); } catch (e) { /* stockage indisponible */ } } return toast(error.message, true); }
      try { localStorage.setItem('myevent.free.' + code, '1'); } catch (e) { /* stockage indisponible */ }
      toast('Demande envoyée, merci !'); return viewGuest(code);
    }
    // Demande payante : réservation de la carte
    try {
      const priority = choice() === '1';
      const [stripe, created] = await Promise.all([loadStripe(), payCall('creer', {
        guest_code: code, title: t.title, artist: t.artist || '', guest_name, priority,
        track_id: t.id || null, track_url: t.url || null, cover_url: t.cover || null, source: t.source || null,
      })]);
      form.style.display = 'none'; pay.style.display = 'flex';
      pay.innerHTML = `<div class="card row" style="gap: 10px; padding: 8px">${trackLine({ title: t.title, artist: t.artist, cover: t.cover })}</div>
        <div class="row" style="justify-content: space-between"><b>${priority ? 'Demande prioritaire' : 'Demande simple'}</b><b>${euros(created.amount_cents)}</b></div>
        <div id="pe" style="min-height: 120px"></div>
        <button class="btn" id="payb">Réserver ${euros(created.amount_cents)} et envoyer</button>
        <button class="btn ghost" id="payx" type="button">Annuler</button>
        <p class="small" style="margin: 0">Débité seulement si le DJ accepte votre titre.</p>`;
      const elements = stripe.elements({ clientSecret: created.client_secret, appearance: { theme: 'night', variables: { colorPrimary: '#e30d24', fontFamily: 'Inter, system-ui, sans-serif' } } });
      elements.create('payment', { layout: 'tabs', wallets: { applePay: 'auto', googlePay: 'auto' } }).mount('#pe');
      document.getElementById('payx').onclick = reset;
      document.getElementById('payb').onclick = async (ev2) => {
        const pb = ev2.currentTarget; pb.disabled = true;
        try { sessionStorage.setItem('myevent.pay', created.request_id); } catch (err) { /* stockage indisponible */ }
        const { error, paymentIntent } = await stripe.confirmPayment({ elements, redirect: 'if_required', confirmParams: { return_url: `${SITE}/#/i/${code}` } });
        try { sessionStorage.removeItem('myevent.pay'); } catch (err) { /* stockage indisponible */ }
        if (error) { pb.disabled = false; return toast(error.message || 'Paiement refusé', true); }
        const r = await payCall('confirmer', { request_id: created.request_id }).catch(err => ({ ok: false, err }));
        if (!r.ok && paymentIntent?.status !== 'requires_capture') { pb.disabled = false; return toast(r.err?.message || 'Le paiement n’a pas abouti', true); }
        toast('Demande envoyée au DJ, merci !'); reset();
      };
    } catch (err) { toast(err.message, true); }
    finally { b.disabled = false; }
  };
}

// ---------------------------------------------------------------- espace DJ
async function viewDJ() {
  const { data: evs, error } = await sb.from('events').select('*, event_sections(section,status), quotes(status,deposit_status,created_at)').order('event_date');
  if (error) throw error;
  const { data: mats } = await sb.from('material_requests').select('event_id').eq('status', 'en_attente');
  const pendingMat = new Set((mats || []).map(m => m.event_id));
  const archived = evs.filter(e => e.archived_at), live = evs.filter(e => !e.archived_at);
  const upcoming = live.filter(e => daysLeft(e.event_date) >= -1), past = live.filter(e => daysLeft(e.event_date) < -1);
  // Prestation actée = devis signé (dans l'appli ou marqué signé à la main)
  const acted = (e) => !!e.quote_signed_at || (e.quotes || []).some(q => q.status === 'signe');
  const confirmed = upcoming.filter(acted), pending = upcoming.filter(e => !acted(e));
  const card = (e) => {
    const sent = e.event_sections.filter(s => s.status === 'envoye').length;
    const st = pendingMat.has(e.id) ? ['wait', 'Demande matériel'] : sent ? ['todo', `${sent} à valider`] : e.event_sections.every(s => s.status === 'valide') ? ['ok', 'Tout validé'] : ['wait', 'En cours'];
    return `<li><a class="card" href="#/dj/e/${e.id}" style="display: flex; flex-direction: column; gap: 6px; text-decoration: none">
      <span class="row" style="justify-content: space-between"><b style="font-size: 16px">${esc(e.title)}</b><span class="badge ${st[0]}">${st[1]}</span></span>
      <span class="small">${esc(e.event_type)} · ${fmtShort(e.event_date)} · ${jLabel(daysLeft(e.event_date))}</span>
      ${e.quotes?.length ? `<span>${quoteBadge([...e.quotes].sort((a, b) => b.created_at.localeCompare(a.created_at))[0])}</span>` : ''}
      <span class="small" style="color: var(--or)">${e.client_user_id ? 'Client connecté' : 'Client pas encore connecté'} · code ${esc(e.access_code)}</span></a></li>`;
  };
  render(`<header class="top" style="justify-content: space-between"><div><div class="small">Espace DJ</div>${wordmark()}</div><button class="back" id="lo" aria-label="Se déconnecter">${ic('out')}</button></header>
    <main class="main">
      <a class="btn" href="#/dj/new">${ic('plus', 18)} Créer un événement (devis)</a>
      <section class="card row" id="spo" style="gap: 12px; justify-content: space-between"><span class="small">Spotify : vérification…</span></section>
      ${confirmed.length ? `<h2 class="t">Prestations confirmées (${confirmed.length})</h2><ul class="list">${confirmed.map(card).join('')}</ul>` : ''}
      ${pending.length ? `<h2 class="t" style="color: var(--doux)">Devis en attente de signature (${pending.length})</h2><ul class="list dim">${pending.map(card).join('')}</ul>` : ''}
      ${!upcoming.length ? '<p class="muted">Aucun événement à venir.</p>' : ''}
      ${past.length ? `<h2 class="t">Passés</h2><ul class="list">${past.map(card).join('')}</ul>` : ''}
      <div class="grid2"><a class="btn ghost" href="#/dj/devis">${ic('doc', 18)} Registre des devis</a><a class="btn ghost" href="#/dj/archives">Archives (${archived.length})</a></div>
    </main>`);
  document.getElementById('lo').onclick = logout;
  drawSpotifyCard(document.getElementById('spo'));
}

// ---------------------------------------------------------------- Spotify (compte du DJ, playlist de la soirée)
async function spotifyCall(action, body = {}) {
  const { data: { session } } = await sb.auth.getSession();
  const r = await fetch('/.netlify/functions/spotify', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session?.access_token }, body: JSON.stringify({ action, ...body }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Spotify indisponible');
  return j;
}
async function payDJ(action, request_id) {
  const { data: { session } } = await sb.auth.getSession();
  const r = await fetch('/.netlify/functions/paiement', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session?.access_token }, body: JSON.stringify({ action, request_id }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Paiement indisponible');
  return j;
}
async function spotifyConnect() {
  const state = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
  try { sessionStorage.setItem('myevent.spotify', state); } catch (e) { /* stockage indisponible */ }
  const { url } = await spotifyCall('url', { state });
  location.href = url;
}
async function drawSpotifyCard(box) {
  try {
    const st = await spotifyCall('etat');
    box.innerHTML = st.connected
      ? `<span style="flex: 1">${ic('music', 18, 'var(--rouge)')} <b>Spotify connecté</b><br><span class="small">Compte ${esc(st.account)} · les titres acceptés vont dans la playlist de chaque soirée</span></span><button type="button" class="btn ghost sm" id="spoff">Déconnecter</button>`
      : `<span style="flex: 1">${ic('music', 18, 'var(--rouge)')} <b>Spotify non connecté</b><br><span class="small">Connectez votre compte pour remplir automatiquement la playlist de chaque soirée</span></span><button type="button" class="btn sm" id="spon">Connecter</button>`;
    const on = document.getElementById('spon'), off = document.getElementById('spoff');
    if (on) on.onclick = () => spotifyConnect().catch(fail);
    if (off) off.onclick = async () => { if (!confirm('Déconnecter Spotify ? Les titres acceptés ne seront plus ajoutés aux playlists.')) return; await spotifyCall('deconnecter').catch(fail); drawSpotifyCard(box); };
  } catch (e) { box.innerHTML = `<span class="small">Spotify : ${esc(e.message)}</span>`; }
}
async function viewSpotifyReturn(query) {
  const p = new URLSearchParams(query);
  let saved = null;
  try { saved = sessionStorage.getItem('myevent.spotify'); sessionStorage.removeItem('myevent.spotify'); } catch (e) { /* stockage indisponible */ }
  render(`${top('Spotify', '/dj')}<main class="main"><p class="muted">Connexion à Spotify…</p></main>`);
  if (p.get('error')) { toast('Connexion Spotify annulée', true); return go('/dj'); }
  if (!p.get('code') || !saved || p.get('state') !== saved) { toast('Connexion Spotify non vérifiée : recommencez depuis l’espace DJ', true); return go('/dj'); }
  try { const r = await spotifyCall('echange', { code: p.get('code') }); toast('Spotify connecté : ' + r.account); }
  catch (e) { fail(e); }
  go('/dj');
}


async function viewDJEvent(id) {
  const ev = await getEvent(id);
  const secs = await loadSections(ev.id);
  const { data: mats } = await sb.from('material_requests').select('*').eq('event_id', ev.id).order('created_at', { ascending: false });
  const quote = await latestQuote(ev.id).catch(() => null);
  const invite = `Bonjour,\n\nVotre espace My Event by BELANIM.FR est prêt pour préparer votre ${ev.event_type.toLowerCase()} du ${fmtShort(ev.event_date)}.\n\n1. Rendez-vous sur ${SITE}\n2. Connectez-vous avec votre e-mail${ev.client_email ? ' (' + ev.client_email + ')' : ''}\n3. Saisissez votre code d’accès : ${ev.access_code}\n\nÀ très vite !\nBELANIM.FR`;
  const local = (d) => d ? new Date(new Date(d).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';
  render(`${top(esc(ev.title), '/dj')}<main class="main">
    <section class="card hero"><div style="font-size: 13px">${esc(ev.event_type)} · ${fmtDate(ev.event_date)}</div><div class="row" style="align-items: baseline"><span class="big">${jLabel(daysLeft(ev.event_date))}</span></div>${ev.venue ? `<div style="font-size: 13px">${esc(ev.venue)}</div>` : ''}</section>
    <section class="card" style="display: flex; flex-direction: column; gap: 10px">
      <div class="lbl" style="margin: 0">Code d’accès client</div><div class="code">${esc(ev.access_code)}</div>
      <span class="small">${ev.client_user_id ? '✓ Le client est connecté à son espace.' : 'Le client ne s’est pas encore connecté.'}</span>
      <button class="btn ghost sm" id="cpinv" style="width: 100%">Copier le message d’invitation</button>
    </section>
    <details class="card"><summary style="cursor: pointer; font-weight: 600; min-height: 32px; display: flex; align-items: center">Modifier les infos de l’événement</summary>
      <form id="info" style="display: flex; flex-direction: column; gap: 12px; margin-top: 12px">
        <div><label class="lbl" for="ei_ti">Nom de l’événement</label><input id="ei_ti" class="fld" required value="${esc(ev.title)}"></div>
        <div><label class="lbl" for="ei_ty">Type</label><select id="ei_ty" class="fld">${['Mariage', 'Anniversaire', 'Soirée d’entreprise', 'Soirée privée', 'Autre'].map(t => `<option${t === ev.event_type ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
        <div><label class="lbl" for="ei_da">Date</label><input id="ei_da" class="fld" type="date" required value="${esc(ev.event_date)}"></div>
        <div><label class="lbl" for="ei_ve">Lieu</label><input id="ei_ve" class="fld" value="${esc(ev.venue)}"></div>
        <div><label class="lbl" for="ei_em">E-mail du client</label><input id="ei_em" class="fld" type="email" value="${esc(ev.client_email)}"></div>
        <button class="btn ghost">Enregistrer les infos</button>
      </form>
      ${ev.client_user_id ? `<div style="border-top: 1px solid var(--bord); margin-top: 14px; padding-top: 14px; display: flex; flex-direction: column; gap: 8px"><span class="small">Le mauvais compte s’est connecté, ou le client change d’adresse e-mail ? Détachez-le : un nouveau code d’accès est créé, à envoyer au client.</span><button type="button" class="btn ghost sm" id="detach" style="width: 100%">Détacher le client et créer un nouveau code</button></div>` : ''}
    </details>
    <h2 class="t">Fiche du client</h2>
    <ul class="list">${SECTIONS.map(s => { const p = sectionProgress(s.id, secs[s.id]?.data); return `<li><a class="card row" href="#/dj/e/${ev.id}/s/${s.id}" style="text-decoration: none; gap: 12px">${ic(s.icon, 22, 'var(--rouge)')}<span style="flex: 1"><b>${s.title}</b><br><span class="small">${p.filled}/${p.n} renseigné${p.filled > 1 ? 's' : ''}</span></span>${badge(secs[s.id]?.status || 'a_remplir')}</a></li>`; }).join('')}</ul>
    <div class="grid2"><a class="btn ghost" href="#/dj/e/${ev.id}/echanges">${ic('chat', 18)} Échanges</a><a class="btn ghost" href="#/dj/e/${ev.id}/invites">${ic('qr', 18)} Invités</a></div>
    <h2 class="t">Devis et matériel</h2>
    <a class="card row" href="#/dj/e/${ev.id}/devis${quote ? '/4' : ''}" style="text-decoration: none; gap: 12px">${ic('doc', 22, 'var(--rouge)')}<span style="flex: 1"><b>${quote ? 'Devis N° ' + esc(quote.number) : 'Créer le devis'}</b><br><span class="small">${quote ? euro(quote.signed_total_cents ?? quote.total_cents) : 'Infos essentielles, client, technique, envoi'}</span></span>${quoteBadge(quote)}</a>
    <label class="card switch"><span><b>Devis signé</b><br><span class="small">${ev.quote_signed_at ? 'Signé le ' + fmtDT(ev.quote_signed_at) : 'Verrouille automatiquement le matériel'}</span></span><input type="checkbox" id="signed"${ev.quote_signed_at ? ' checked' : ''}></label>
    <label class="card switch"><span><b>Matériel verrouillé</b><br><span class="small">Le client ne peut plus modifier le matériel</span></span><input type="checkbox" id="mlock"${ev.material_locked ? ' checked' : ''}></label>
    ${mats?.length ? `<ul class="list">${mats.map(m => `<li class="card" style="display: flex; flex-direction: column; gap: 8px; border-color: ${m.status === 'en_attente' ? 'var(--or)' : 'var(--bord)'}"><b>Demande de modification</b><span style="font-size: 14px">${esc(m.body)}</span><span class="small">${fmtDT(m.created_at)}</span>
      <select class="fld" data-mat="${m.id}" aria-label="Statut de la demande">${[['en_attente', 'En attente'], ['devis_envoye', 'Devis modifié envoyé'], ['acceptee', 'Acceptée'], ['refusee', 'Refusée']].map(([v, l]) => `<option value="${v}"${m.status === v ? ' selected' : ''}>${l}</option>`).join('')}</select></li>`).join('')}</ul>` : ''}
    <h2 class="t">Demandes des invités</h2>
    <form id="gw" class="card" style="display: flex; flex-direction: column; gap: 12px">
      <div style="display: flex; flex-direction: column; gap: 12px"><div><label class="lbl" for="gf">Ouverture</label><input id="gf" class="fld" type="datetime-local" value="${local(ev.guests_open_from)}"></div><div><label class="lbl" for="gt">Fermeture</label><input id="gt" class="fld" type="datetime-local" value="${local(ev.guests_open_to)}"></div></div>
      <div><label class="lbl" for="gp">Règle</label><select id="gp" class="fld">${[['refus', 'Refus'], ['accord', 'Accord'], ['conditions', 'Accord sous conditions']].map(([v, l]) => `<option value="${v}"${ev.request_policy === v ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
      <div><label class="lbl" for="gc">Conditions</label><input id="gc" class="fld" value="${esc(ev.request_conditions)}"></div>
      <label class="card switch" style="padding: 12px"><span><b>Votes des invités</b><br><span class="small">Les invités votent 👍 / 👎 pour les titres en attente ; les plus aimés remontent dans votre liste</span></span><input type="checkbox" id="gvote"${ev.votes_enabled !== false ? ' checked' : ''}></label>
      <label class="card switch" style="padding: 12px"><span><b>Demandes gratuites</b><br><span class="small">Une par téléphone. Vous pouvez toujours les refuser</span></span><input type="checkbox" id="gfree"${(ev.free_requests_enabled ?? ev.payments_enabled === false) ? ' checked' : ''}></label>
      <label class="card switch" style="padding: 12px"><span><b>Demandes payantes</b><br><span class="small">La carte de l’invité est réservée, débitée seulement si vous acceptez le titre</span></span><input type="checkbox" id="gpay"${ev.payments_enabled !== false ? ' checked' : ''}></label>
      <div class="grid2" id="gprices"${ev.payments_enabled === false ? ' style="display: none"' : ''}>
        <div><label class="lbl" for="gps">Demande simple (€)</label><input id="gps" class="fld" type="number" min="0.5" step="0.5" inputmode="decimal" value="${((ev.price_simple_cents ?? 100) / 100)}"></div>
        <div><label class="lbl" for="gpp">Prioritaire (€)</label><input id="gpp" class="fld" type="number" min="0.5" step="0.5" inputmode="decimal" value="${((ev.price_priority_cents ?? 500) / 100)}"></div>
      </div>
      <button class="btn ghost">Enregistrer</button>
    </form>
    <h2 class="t">Archiver ou supprimer</h2>
    <section class="card" style="display: flex; flex-direction: column; gap: 10px">
      ${ev.archived_at ? `<span class="small">Archivé le ${fmtDT(ev.archived_at)}.</span><button class="btn ghost" id="unarch">Restaurer l’événement</button>`
        : `<span class="small">L’archive retire l’événement de vos listes sans rien effacer (fiche, échanges, devis). Vous pouvez le restaurer à tout moment.</span><button class="btn ghost" id="arch">Archiver l’événement</button>`}
      ${quote && (quote.status === 'signe' || quote.deposit_status === 'paye' || quote.deposit_status === 'virement')
        ? '<span class="small" style="color: var(--or)">Devis signé ou acompte reçu : cet événement ne peut pas être supprimé, seulement archivé (trace de la vente).</span>'
        : `<button class="btn ghost" id="del" style="border-color: var(--rouge); color: var(--rouge-clair)">Supprimer définitivement</button>`}
    </section>
  </main>`);
  const archBtn = document.getElementById('arch'), unarch = document.getElementById('unarch'), del = document.getElementById('del');
  if (archBtn) archBtn.onclick = async () => { const { error } = await sb.from('events').update({ archived_at: new Date().toISOString() }).eq('id', ev.id); if (error) return fail(error); toast('Événement archivé'); go('/dj'); };
  if (unarch) unarch.onclick = async () => { const { error } = await sb.from('events').update({ archived_at: null }).eq('id', ev.id); if (error) return fail(error); toast('Événement restauré'); viewDJEvent(id); };
  if (del) del.onclick = () => deleteEvent(ev);
  document.getElementById('cpinv').onclick = () => navigator.clipboard.writeText(invite).then(() => toast('Message copié : collez-le dans un e-mail ou un SMS'));
  const upd = async (patch, msg) => { const { error } = await sb.from('events').update(patch).eq('id', ev.id); if (error) return fail(error); toast(msg); viewDJEvent(id); };
  document.getElementById('info').onsubmit = (e) => {
    e.preventDefault();
    upd({ title: document.getElementById('ei_ti').value.trim(), event_type: document.getElementById('ei_ty').value, event_date: document.getElementById('ei_da').value, venue: document.getElementById('ei_ve').value.trim() || null, client_email: document.getElementById('ei_em').value.trim() || null }, 'Infos enregistrées');
  };
  const det = document.getElementById('detach');
  if (det) det.onclick = () => {
    if (!confirm('Détacher le client actuel ? Il n’aura plus accès à cet événement. Un nouveau code sera créé.')) return;
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = (n) => Array.from(crypto.getRandomValues(new Uint32Array(n)), x => A[x % A.length]).join('');
    upd({ client_user_id: null, access_code: `${r(4)}-${r(4)}` }, 'Client détaché : nouveau code créé');
  };
  document.getElementById('signed').onchange = (e) => upd({ quote_signed_at: e.target.checked ? new Date().toISOString() : null }, e.target.checked ? 'Devis signé : matériel verrouillé' : 'Signature retirée');
  document.getElementById('mlock').onchange = (e) => upd({ material_locked: e.target.checked }, e.target.checked ? 'Matériel verrouillé' : 'Matériel déverrouillé');
  document.querySelectorAll('[data-mat]').forEach(s => s.onchange = async () => { await sb.from('material_requests').update({ status: s.value }).eq('id', s.dataset.mat); toast('Statut mis à jour'); });
  document.getElementById('gpay').onchange = (e) => { document.getElementById('gprices').style.display = e.target.checked ? '' : 'none'; };
  document.getElementById('gw').onsubmit = (e) => {
    e.preventDefault();
    const f = document.getElementById('gf').value, t = document.getElementById('gt').value;
    const cents = (id) => Math.round(parseFloat(document.getElementById(id).value.replace(',', '.')) * 100);
    const payOn = document.getElementById('gpay').checked, ps = cents('gps'), pp = cents('gpp');
    if (payOn && (!(ps >= 50) || !(pp >= 50))) return toast('Prix minimum : 0,50 €', true);
    upd({ guests_open_from: f ? new Date(f).toISOString() : null, guests_open_to: t ? new Date(t).toISOString() : null, request_policy: document.getElementById('gp').value, request_conditions: document.getElementById('gc').value.trim() || null,
      ...('payments_enabled' in ev ? { payments_enabled: payOn, ...(payOn ? { price_simple_cents: ps, price_priority_cents: pp } : {}) } : {}),
      ...('free_requests_enabled' in ev ? { free_requests_enabled: document.getElementById('gfree').checked } : {}),
      ...('votes_enabled' in ev ? { votes_enabled: document.getElementById('gvote').checked } : {}) }, 'Réglages invités enregistrés');
  };
}


// ---------------------------------------------------------------- devis (espace DJ)
const QST = { brouillon: ['wait', 'Devis brouillon'], envoye: ['todo', 'Devis envoyé'], signe: ['ok', 'Devis signé'], refuse: ['todo', 'Devis refusé'] };
const DEP = { aucun: '', en_cours: 'Acompte en cours', paye: 'Acompte payé (carte)', virement: 'Acompte reçu (virement)' };
const quoteBadge = (q) => q ? `<span class="badge ${q.deposit_status === 'paye' || q.deposit_status === 'virement' ? 'ok' : QST[q.status][0]}">${q.deposit_status === 'paye' || q.deposit_status === 'virement' ? 'Acompte reçu' : QST[q.status][1]}</span>` : '';
async function latestQuote(eventId) {
  const { data, error } = await sb.from('quotes').select('*').eq('event_id', eventId).order('created_at', { ascending: false }).limit(1);
  if (error) throw error;
  return data?.[0] || null;
}
async function createQuote(ev, data) {
  const { data: number, error: e1 } = await sb.rpc('next_quote_number');
  if (e1) throw e1;
  const d = data || newQuoteData(ev);
  const { data: q, error } = await sb.from('quotes').insert({ event_id: ev.id, number, data: withComputed(d), total_cents: quoteTotal(d) }).select().single();
  if (error) throw error;
  return q;
}

// Fiche « l'essentiel » (étape 1), partagée entre la création et la modification
const essFields = (e) => `
  <div><label class="lbl" for="q_ty">Type d’événement</label><select id="q_ty" class="fld">${EVENT_TYPES.map(t => `<option${t === e.type ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
  <div><label class="lbl" for="q_da">Date de l’événement</label><input id="q_da" class="fld" type="date" required value="${esc(e.date)}"></div>
  <div><label class="lbl" for="q_li">Lieu (nom de la salle, ville)</label><input id="q_li" class="fld" required value="${esc(e.lieu)}" placeholder="Ex. : Trets – Le Mas des Auréliens"></div>
  <div class="grid2"><div><label class="lbl" for="q_de">Début de prestation</label><input id="q_de" class="fld" type="time" value="${esc(e.debut)}"></div><div><label class="lbl" for="q_fi">Fin de prestation</label><input id="q_fi" class="fld" type="time" value="${esc(e.fin)}"></div></div>
  <p class="small" id="q_h" style="margin: -6px 0 0"></p>
  <div class="grid2"><div><label class="lbl" for="q_pu">Public (moins de… personnes)</label><input id="q_pu" class="fld" type="number" min="1" inputmode="numeric" value="${esc(e.public)}"></div>
    <div><label class="lbl" for="q_io">Installation</label><select id="q_io" class="fld">${['intérieur', 'extérieur'].map(v => `<option${v === e.interieur ? ' selected' : ''}>${v}</option>`).join('')}</select></div></div>
  <div><label class="lbl" for="q_so">Origine de la demande</label><select id="q_so" class="fld">${SOURCES.map(v => `<option${v === e.source ? ' selected' : ''}>${v}</option>`).join('')}</select></div>`;
function readEss(e) {
  const v = (id) => document.getElementById(id).value;
  Object.assign(e, { type: v('q_ty'), date: v('q_da'), lieu: v('q_li').trim(), debut: v('q_de'), fin: v('q_fi'), public: Number(v('q_pu')) || '', interieur: v('q_io'), source: v('q_so') });
}
function bindHours() {
  const upd = () => { const h = hoursBetween(document.getElementById('q_de').value, document.getElementById('q_fi').value); document.getElementById('q_h').textContent = h ? `Durée de prestation : ${String(h).replace('.', ',')} h` : ''; };
  document.getElementById('q_de').oninput = upd; document.getElementById('q_fi').oninput = upd; upd();
}

// « Créer un événement » : l'événement est créé en brouillon (aucun e-mail au client) avec son devis
function viewDJNew() {
  const d = newQuoteData(null);
  render(`${top('Nouveau devis', '/dj')}<main class="main">
    <div class="steps"><a class="on">1. L’essentiel</a><a>2. Client</a><a>3. Technique</a><a>4. Envoi</a></div>
    <p class="muted">L’événement est créé en <b style="color: #fff">brouillon</b> : rien n’est envoyé au client tant que vous n’envoyez pas le devis.</p>
    <form id="f" style="display: flex; flex-direction: column; gap: 14px">${essFields(d.essentiel)}<button class="btn">Suivant : le client</button></form></main>`);
  bindHours();
  document.getElementById('f').onsubmit = async (e) => {
    e.preventDefault();
    readEss(d.essentiel);
    const b = e.submitter; if (b) b.disabled = true;
    try {
      const { data: ev, error } = await sb.from('events').insert({ title: `${d.essentiel.type} du ${frDate(d.essentiel.date)}`, event_type: d.essentiel.type, event_date: d.essentiel.date, venue: d.essentiel.lieu || null }).select().single();
      if (error) throw error;
      const q = await createQuote(ev, d);
      toast(`Devis N° ${q.number} créé`); go(`/dj/e/${ev.id}/devis/2`);
    } catch (err) { fail(err); if (b) b.disabled = false; }
  };
}

async function viewQuoteEditor(id, stepArg) {
  const ev = await getEvent(id);
  let q = await latestQuote(ev.id);
  if (!q) q = await createQuote(ev);
  const d = structuredClone(q.data);
  // compléter un devis enregistré avec une ancienne version du catalogue
  const ref = newQuoteData(ev);
  for (const k of ['essentiel', 'client']) d[k] = { ...ref[k], ...(d[k] || {}) };
  for (const l of ref.lines) if (!d.lines?.find(x => x.id === l.id)) (d.lines ||= []).push({ ...l, on: false });
  for (const n of ref.notes) if (!d.notes?.find(x => x.id === n.id)) (d.notes ||= []).push(n);
  d.deposit_pct ??= 30;
  const locked = q.status === 'signe';
  let step = locked ? 4 : Math.min(Math.max(Number(stepArg) || 1, 1), 4);
  const base = `/dj/e/${ev.id}/devis`;

  const save = async () => {
    if (locked) return true;
    const patch = { data: withComputed(d), total_cents: quoteTotal(d), updated_at: new Date().toISOString() };
    const { data: nq, error } = await sb.from('quotes').update(patch).eq('id', q.id).select().single();
    if (error) { fail(error); return false; }
    q = nq;
    const c = d.client, e = d.essentiel;
    await sb.from('events').update({ title: c.noms || ev.title, event_type: e.type, event_date: e.date || ev.event_date, venue: e.lieu || null, client_email: c.email || ev.client_email || null }).eq('id', ev.id);
    return true;
  };
  const readStep = () => {
    if (step === 1) readEss(d.essentiel);
    if (step === 2) { const c = d.client; for (const k of Object.keys(c)) { const el = document.getElementById('c_' + k); if (el) c[k] = el.value.trim(); } }
    if (step === 3) {
      for (const l of d.lines) {
        const g = (k) => document.querySelector(`[data-l="${l.id}"][data-k="${k}"]`);
        l.on = g('on').checked; l.offert = g('offert')?.checked || false;
        const kind = document.querySelector(`[data-l="${l.id}"][data-k="kind"]:checked`)?.value;
        if (kind) { l.option = kind !== 'inclus'; l.preselect = kind === 'retirable'; }
        if (g('pu')) l.pu = parseFloat(String(g('pu').value).replace(',', '.')) || 0;
        if (g('qty')) l.qty = parseFloat(String(g('qty').value).replace(',', '.')) || 0;
        if (l.id === 'dj') { l.mode = document.querySelector('[data-l="dj"][data-k="mode"]:checked')?.value || 'horaire'; l.forfait = parseFloat(String(g('forfait').value).replace(',', '.')) || 0; }
      }
      for (const n of d.notes) n.on = document.querySelector(`[data-n="${n.id}"]`).checked;
      d.note_libre = document.getElementById('q_nl').value.trim();
      d.deposit_pct = Math.min(100, Math.max(0, Number(document.getElementById('q_dp').value) || 30));
    }
  };
  const goStep = async (n) => { if (!locked) { readStep(); if (!(await save())) return; } step = n; history.replaceState(null, '', `#${base}/${n}`); draw(); window.scrollTo(0, 0); };

  const stepHTML = () => {
    if (step === 1) return `<form id="sf" style="display: flex; flex-direction: column; gap: 14px">${essFields(d.essentiel)}<button class="btn">Suivant : le client</button></form>`;
    if (step === 2) {
      const c = d.client, f = (k, label, type = 'text', extra = '') => `<div><label class="lbl" for="c_${k}">${label}</label><input id="c_${k}" class="fld" type="${type}" value="${esc(c[k])}"${extra}></div>`;
      const sel = (k, label, opts) => `<div><label class="lbl" for="c_${k}">${label}</label><select id="c_${k}" class="fld">${opts.map(o => `<option${o === c[k] ? ' selected' : ''}>${o}</option>`).join('')}</select></div>`;
      return `<form id="sf" style="display: flex; flex-direction: column; gap: 14px">
        ${sel('civilite', 'Formule de politesse', CIVILITES)}
        ${f('noms', 'À l’attention de (noms complets)', 'text', ' required placeholder="Ex. : Gilles Marré et Valérie Fiorino"')}
        <div class="grid2">${sel('dest_civilite', 'Destinataire', ['Madame', 'Monsieur'])}${f('dest_nom', 'Nom du destinataire', 'text', ' placeholder="Ex. : Valérie Fiorino"')}</div>
        <div class="grid2">${f('tel', 'Téléphone', 'tel', ' inputmode="tel"')}${f('email', 'E-mail', 'email', ' required')}</div>
        ${f('adresse', 'Adresse')}${f('cp_ville', 'Code postal et ville')}
        ${f('siret', 'SIRET (si professionnel)', 'text', ' inputmode="numeric"')}
        <div class="grid2"><button type="button" class="btn ghost" data-go="1">Précédent</button><button class="btn">Suivant</button></div></form>`;
    }
    if (step === 3) {
      const lineCard = (l) => {
        const k = (x) => `data-l="${l.id}" data-k="${x}"`;
        const isDj = l.id === 'dj';
        return `<li class="card qline">
          <label class="switch" style="min-height: 0"><span><b>${esc(CATALOGUE.find(c => c.id === l.id)?.label || l.label)}</b>${l.inclus ? ' <span class="badge ok">inclus</span>' : l.option ? ` <span class="badge wait">${l.preselect ? 'retirable' : 'option'}</span>` : ''}</span><input type="checkbox" ${k('on')}${l.on ? ' checked' : ''}></label>
          ${isDj ? `<div class="chips"><label class="chip"><input type="radio" name="djm" ${k('mode')} value="horaire"${l.mode !== 'forfait' ? ' checked' : ''}>Forfait horaire</label><label class="chip"><input type="radio" name="djm" ${k('mode')} value="forfait"${l.mode === 'forfait' ? ' checked' : ''}>Forfait total</label></div>
            <div class="grid2"><div><label class="lbl">Tarif horaire (€/h)</label><input class="fld" ${k('pu')} inputmode="decimal" value="${l.pu}"></div><div><label class="lbl">Forfait total (€)</label><input class="fld" ${k('forfait')} inputmode="decimal" value="${l.forfait ?? ''}"></div></div>
            <span class="small">Heures calculées d’après les horaires : ${String(hoursBetween(d.essentiel.debut, d.essentiel.fin)).replace('.', ',')} h</span>`
          : l.inclus ? '<span class="small">Affiché « Inclus » sur le devis, sans montant.</span>' : `<div class="grid2"><div><label class="lbl">Prix unitaire (€)</label><input class="fld" ${k('pu')} inputmode="decimal" value="${l.pu}"></div>${l.option ? '<div></div>' : `<div><label class="lbl">Quantité</label><input class="fld" ${k('qty')} inputmode="decimal" value="${l.qty}"></div>`}</div>`}
          ${isDj || l.inclus ? '' : `<div class="chips">${[['inclus', 'Inclus'], ['option', 'Option (le client coche)'], ['retirable', 'Inclus, retirable par le client']].map(([v, t]) => `<label class="chip" style="min-height: 34px; font-size: 12px"><input type="radio" name="kind_${l.id}" ${k('kind')} value="${v}"${(l.option ? (l.preselect ? 'retirable' : 'option') : 'inclus') === v ? ' checked' : ''}>${t}</label>`).join('')}</div>
            <label class="small row" style="gap: 6px; cursor: pointer"><input type="checkbox" ${k('offert')}${l.offert ? ' checked' : ''}> Offert (valeur affichée, non facturée)</label>`}
        </li>`;
      };
      return `<form id="sf" style="display: flex; flex-direction: column; gap: 14px">
        <p class="muted">Cochez ce qui est inclus. Les textes du devis se remplissent avec la date, les horaires et le public.</p>
        <ul class="list">${d.lines.map(lineCard).join('')}</ul>
        <h2 class="t">Observations</h2>
        <ul class="list">${d.notes.map(n => { const t = NOTES.find(x => x.id === n.id); return t ? `<li><label class="card row" style="gap: 10px; align-items: flex-start; cursor: pointer; font-size: 13px"><input type="checkbox" data-n="${n.id}"${n.on ? ' checked' : ''}${t.fixed ? ' disabled' : ''} style="margin-top: 3px"><span>${esc(t.text)}</span></label></li>` : ''; }).join('')}</ul>
        <div><label class="lbl" for="q_nl">Observation libre (facultatif)</label><textarea id="q_nl" class="fld">${esc(d.note_libre)}</textarea></div>
        <div><label class="lbl" for="q_dp">Acompte à la signature (%)</label><input id="q_dp" class="fld" type="number" min="0" max="100" value="${d.deposit_pct}"></div>
        <div class="card total-bar"><span>Total</span><span id="q_tot">${euro(quoteTotal(d))}</span></div>
        <div class="grid2"><button type="button" class="btn ghost" data-go="2">Précédent</button><button class="btn">Aperçu et envoi</button></div></form>`;
    }
    // étape 4 : aperçu et envoi
    const link = `${SITE}/#/devis/${q.public_token}`;
    const dep = q.deposit_status;
    return `
      <section class="card" style="display: flex; flex-direction: column; gap: 8px">
        <span class="row" style="justify-content: space-between"><b>${esc(quoteName(q.number, d))}</b>${quoteBadge(q)}</span>
        <span class="small">Total : <b style="color: #fff">${euro(q.signed_total_cents ?? quoteTotal(d))}</b>${q.status === 'signe' ? ` · signé le ${fmtDT(q.signed_at)} par ${esc(q.signed_by)} (${q.sign_method === 'pdf' ? 'PDF' : 'dans l’appli'})` : q.sent_at ? ` · envoyé le ${fmtDT(q.sent_at)}` : ''}</span>
        ${q.status === 'signe' ? `<span class="small">Acompte : <b style="color: ${dep === 'paye' || dep === 'virement' ? '#fff' : 'var(--or)'}">${q.deposit_cents != null ? euro(q.deposit_cents) : ''} · ${DEP[dep] || 'pas encore reçu'}</b></span>` : ''}
      </section>
      ${q.status !== 'signe' ? `<button class="btn" id="send">${ic('send', 18)} ${q.status === 'envoye' ? 'Renvoyer le devis au client' : 'Envoyer le devis au client'}</button>
        <span class="small">E-mail à <b style="color: #fff">${esc(d.client.email || '— adresse manquante —')}</b> avec le lien pour consulter, choisir les options, signer et régler l’acompte.</span>` : ''}
      <div class="grid2"><button class="btn ghost" id="pdf">Imprimer / PDF</button><button class="btn ghost" id="cplink">Copier le lien client</button></div>
      ${q.status === 'envoye' ? `<details class="card"><summary style="cursor: pointer; font-weight: 600">Le client a signé le PDF ?</summary>
        <form id="pdfsign" style="display: flex; flex-direction: column; gap: 10px; margin-top: 10px">
          <div><label class="lbl" for="ps_n">Signé par</label><input id="ps_n" class="fld" required value="${esc(d.client.dest_nom || d.client.noms)}"></div>
          ${quoteLines(d).filter(l => l.option).map(l => `<label class="small row" style="gap: 8px"><input type="checkbox" data-po="${l.id}"${l.preselect ? ' checked' : ''}> Option retenue : ${esc(l.label)} (+ ${euro(l.amount)})</label>`).join('')}
          <label class="small row" style="gap: 8px"><input type="checkbox" id="ps_ph"> Autorisation photo cochée</label>
          <button class="btn ghost">Enregistrer la signature</button></form></details>` : ''}
      ${q.status === 'signe' && dep !== 'paye' && dep !== 'virement' ? `<button class="btn ghost" id="depv">Acompte reçu (virement, chèque ou espèces)</button>` : ''}
      ${!locked ? `<button type="button" class="btn ghost" data-go="3">Modifier le devis</button>` : `<p class="small">Devis signé : il n’est plus modifiable. Pour un changement, faites un devis modifié.</p>`}
      <h2 class="t">Aperçu</h2>
      ${quoteDocument(q.status === 'signe' ? q : { ...q, data: d }, CGV)}
      <input type="hidden" id="qlink" value="${esc(link)}">`;
  };

  const draw = () => {
    render(`${top('Devis ' + esc(q.number), `/dj/e/${ev.id}`)}<main class="main">
      ${locked ? '' : `<nav class="steps" aria-label="Étapes du devis">${['1. L’essentiel', '2. Client', '3. Technique', '4. Envoi'].map((t, i) => `<a href="#${base}/${i + 1}" data-go="${i + 1}" class="${step === i + 1 ? 'on' : ''}">${t}</a>`).join('')}</nav>`}
      ${stepHTML()}
    </main>`);
    document.querySelectorAll('[data-go]').forEach(a => a.onclick = (e) => { e.preventDefault(); goStep(Number(a.dataset.go)); });
    const sf = document.getElementById('sf');
    if (sf) sf.onsubmit = (e) => { e.preventDefault(); goStep(step + 1); };
    if (step === 1) bindHours();
    if (step === 3) sf.oninput = sf.onchange = () => { readStep(); document.getElementById('q_tot').textContent = euro(quoteTotal(d)); };
    if (step === 4) bindSend();
  };

  const bindSend = () => {
    const link = document.getElementById('qlink').value;
    document.getElementById('pdf').onclick = () => window.print();
    document.getElementById('cplink').onclick = () => navigator.clipboard.writeText(link).then(() => toast('Lien du devis copié'));
    const send = document.getElementById('send');
    if (send) send.onclick = async () => {
      if (!d.client.email) return toast('Ajoutez l’e-mail du client (étape 2)', true);
      if (!confirm(`Envoyer le devis N° ${q.number} à ${d.client.email} ?`)) return;
      send.disabled = true;
      try {
        const { data: { session } } = await sb.auth.getSession();
        const r = await fetch('/.netlify/functions/paiement', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session?.access_token }, body: JSON.stringify({ action: 'devis_envoyer', quote_id: q.id, site: SITE }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || 'Envoi impossible');
        if (j.fallback) {
          // Envoi automatique pas encore réglé : on ouvre la messagerie avec le message prêt
          await sb.from('quotes').update({ status: 'envoye', sent_at: new Date().toISOString() }).eq('id', q.id);
          location.href = `mailto:${encodeURIComponent(d.client.email)}?subject=${encodeURIComponent(j.subject)}&body=${encodeURIComponent(j.text)}`;
          toast('Votre messagerie s’ouvre avec le message prêt');
        } else toast('Devis envoyé au client');
        q = await latestQuote(ev.id); draw();
      } catch (err) { fail(err); send.disabled = false; }
    };
    const ps = document.getElementById('pdfsign');
    if (ps) ps.onsubmit = async (e) => {
      e.preventDefault();
      const opts = [...ps.querySelectorAll('[data-po]:checked')].map(x => x.dataset.po);
      const tot = quoteTotal(d, opts);
      const { error } = await sb.from('quotes').update({ status: 'signe', sign_method: 'pdf', signed_at: new Date().toISOString(), signed_by: document.getElementById('ps_n').value.trim(),
        client_choices: { options: opts, photo: document.getElementById('ps_ph').checked, cgv: true }, signed_total_cents: tot, deposit_cents: Math.round(tot * (d.deposit_pct ?? 30) / 100) }).eq('id', q.id);
      if (error) return fail(error);
      await sb.from('events').update({ quote_signed_at: new Date().toISOString() }).eq('id', ev.id).is('quote_signed_at', null);
      toast('Signature enregistrée : matériel verrouillé'); viewQuoteEditor(id, 4);
    };
    const dv = document.getElementById('depv');
    if (dv) dv.onclick = async () => {
      if (!confirm('Confirmer la réception de l’acompte ?')) return;
      const { error } = await sb.from('quotes').update({ deposit_status: 'virement', deposit_paid_at: new Date().toISOString() }).eq('id', q.id);
      if (error) return fail(error);
      toast('Acompte enregistré : date réservée'); viewQuoteEditor(id, 4);
    };
  };
  draw();
}

// ---------------------------------------------------------------- devis (page client, sans compte)
async function viewQuoteClient(token) {
  const { data: q, error } = await sb.rpc('quote_public', { p_token: token });
  if (error) {
    render(`<main class="main" style="padding-top: 40px; text-align: center">${wordmark()}<p class="muted">Ce devis est introuvable. Vérifiez le lien reçu par e-mail ou contactez ${DJ.email}.</p></main>`);
    return;
  }
  const d = q.data, signed = q.status === 'signe';
  const opts = quoteLines(d).filter(l => l.option);
  const depOk = q.deposit_status === 'paye' || q.deposit_status === 'virement';
  // Retour d'un moyen de paiement qui a ouvert une autre page
  let back = null;
  try { back = sessionStorage.getItem('myevent.dep'); sessionStorage.removeItem('myevent.dep'); } catch (e) { /* stockage indisponible */ }
  if (back === token && signed && !depOk) { payCall('acompte_confirmer', { token }).then(r => { if (r.ok) { toast('Acompte reçu, merci ! Votre date est réservée.'); viewQuoteClient(token); } }).catch(() => {}); }

  const depositBlock = signed ? (depOk
    ? `<section class="card" style="border-color: var(--rouge)"><b class="t" style="font-size: 18px">✓ Votre date est réservée</b><p class="muted" style="margin-top: 6px">Acompte de ${euro(q.deposit_cents)} reçu. Merci pour votre confiance !</p></section>`
    : `<section class="card hero" style="display: flex; flex-direction: column; gap: 10px">
        <b class="t" style="font-size: 20px">Dernière étape : l’acompte</b>
        <span>Sans acompte, <b>pas de soirée réservée</b> : la date reste disponible pour d’autres clients tant que l’acompte de <b>${euro(q.deposit_cents)}</b> (${d.deposit_pct ?? 30} %) n’est pas reçu.</span>
      </section>
      <section class="card" id="depbox" style="display: flex; flex-direction: column; gap: 14px">
        <div style="display: flex; flex-direction: column; gap: 6px"><span class="row" style="justify-content: space-between"><b>1. Par virement</b><span class="badge ok">Recommandé · sans frais</span></span>
          <span class="small">IBAN : <b style="color: #fff; user-select: all">${DJ.iban}</b><br>Titulaire : ${DJ.ibanHolder} (${DJ.bank})<br>Montant : <b style="color: #fff">${euro(q.deposit_cents)}</b> · Référence à indiquer : <b style="color: #fff">${esc(q.number)}</b><br>Votre date est réservée dès réception du virement.</span>
          <button type="button" class="btn ghost sm" id="cpiban" style="width: 100%">Copier l’IBAN</button></div>
        <div style="border-top: 1px solid var(--bord); padding-top: 14px; display: flex; flex-direction: column; gap: 6px"><b>2. Par carte ou Apple Pay</b>
          <button class="btn ghost" id="depcb">Régler l’acompte en ligne (${euro(q.deposit_cents)})</button>
          <span class="small">Paiement sécurisé par Stripe. Votre date est réservée immédiatement.</span></div>
        <div style="border-top: 1px solid var(--bord); padding-top: 14px; display: flex; flex-direction: column; gap: 4px"><b>3. En espèces</b>
          <span class="small">Le règlement en espèces est accepté, sur rendez-vous à convenir : contactez ${DJ.phone.replace(/ /g, ' ')} ou ${DJ.email}. Votre date est réservée à la remise de l’acompte.</span></div>
      </section>`) : '';
  const spaceBlock = signed && q.access_code ? `<section class="card" style="display: flex; flex-direction: column; gap: 8px"><b>Votre espace My Event</b><span class="small">Préparez votre événement avec votre DJ (déroulé, musique, échanges…). Connectez-vous avec votre e-mail puis saisissez ce code :</span><div class="code">${esc(q.access_code)}</div><a class="btn ghost" href="#/login">Ouvrir mon espace</a></section>` : '';

  render(`<main class="main" style="padding-top: 24px">
    <div style="text-align: center">${wordmark()}<div class="t" style="font-size: 26px; font-weight: 700; margin-top: 6px">Votre devis</div><p class="muted">N° ${esc(q.number)} · ${esc(objet(d))} · ${frDate(d.essentiel.date)}</p></div>
    ${signed ? `<div class="card notice">${ic('check', 20, 'var(--or)')}<span><b>Devis signé le ${fmtDT(q.signed_at)}</b>${q.signed_by ? ' par ' + esc(q.signed_by) : ''}.</span></div>` : ''}
    ${depositBlock}${spaceBlock}
    ${!signed && q.status === 'envoye' ? `<form id="sign" class="card" style="display: flex; flex-direction: column; gap: 12px">
      <b class="t" style="font-size: 18px">Signer en ligne</b>
      ${opts.length ? `<div class="lbl" style="margin: 0">Options</div>${opts.map(l => `<label class="card switch" style="padding: 10px 12px"><span>${esc(l.label)}${l.preselect ? ' <span class="badge ok">inclus</span>' : ''}<br><span class="small">${l.preselect ? 'Inclus dans votre devis : décochez si vous n’en avez pas besoin. ' : ''}${esc(l.text.replace(/^OPTION : /, ''))}</span></span><span class="row" style="gap: 8px"><b style="white-space: nowrap">${l.preselect ? '' : '+ '}${euro(l.amount)}</b><input type="checkbox" data-opt="${l.id}"${l.preselect ? ' checked' : ''}></span></label>`).join('')}` : ''}
      <div class="card total-bar"><span>Total</span><span id="stot">${euro(quoteTotal(d))}</span></div>
      <span class="small" id="sdep">Acompte à la signature (${d.deposit_pct ?? 30} %) : ${euro(Math.round(quoteTotal(d) * (d.deposit_pct ?? 30) / 100))}</span>
      <label class="small row" style="gap: 8px; align-items: flex-start; cursor: pointer"><input type="checkbox" id="sph" style="margin-top: 3px"> <span>J’autorise les prises de vues numériques durant la soirée, par le DJ, à des fins de communication au nom de BELANIM.FR.</span></label>
      <label class="small row" style="gap: 8px; align-items: flex-start; cursor: pointer"><input type="checkbox" id="scg" required style="margin-top: 3px"> <span>J’ai lu les observations (page 2) et les conditions générales de vente (page 4) du devis ci-dessous, et je les accepte.</span></label>
      <div><label class="lbl" for="snm">Nom et prénom (vaut signature « Bon pour accord »)</label><input id="snm" class="fld" required autocomplete="name" value="${esc(d.client.dest_nom || '')}"></div>
      <button class="btn">Bon pour accord : je signe</button>
      <span class="small">Vous préférez signer sur papier ? Imprimez le devis (bouton plus bas), signez-le avec la mention « Bon pour accord » et renvoyez-le à ${DJ.email}.</span>
    </form>` : ''}
    <button class="btn ghost" id="pdf">Imprimer / enregistrer en PDF</button>
    ${quoteDocument(q, CGV)}
    <p class="small" style="text-align: center">BELANIM.FR · ${DJ.phone} · ${DJ.email}</p>
  </main>`);
  document.getElementById('pdf').onclick = () => window.print();
  const form = document.getElementById('sign');
  if (form) {
    const chosen = () => [...form.querySelectorAll('[data-opt]:checked')].map(x => x.dataset.opt);
    form.onchange = () => { const t = quoteTotal(d, chosen()); document.getElementById('stot').textContent = euro(t); document.getElementById('sdep').textContent = `Acompte à la signature (${d.deposit_pct ?? 30} %) : ${euro(Math.round(t * (d.deposit_pct ?? 30) / 100))}`; };
    form.onsubmit = async (e) => {
      e.preventDefault();
      const b = e.submitter; if (b) b.disabled = true;
      const { error: err } = await sb.rpc('sign_quote', { p_token: token, p_name: document.getElementById('snm').value, p_options: chosen(), p_photo: document.getElementById('sph').checked, p_cgv: document.getElementById('scg').checked });
      if (err) { if (b) b.disabled = false; return toast(err.message, true); }
      toast('Devis signé, merci ! Dernière étape : l’acompte.'); viewQuoteClient(token);
    };
  }
  const cpi = document.getElementById('cpiban');
  if (cpi) cpi.onclick = () => navigator.clipboard.writeText(DJ.iban.replace(/ /g, '')).then(() => toast('IBAN copié'));
  const cb = document.getElementById('depcb');
  if (cb) cb.onclick = async () => {
    cb.disabled = true;
    try {
      const [stripe, created] = await Promise.all([loadStripe(), payCall('acompte_creer', { token })]);
      const box = document.getElementById('depbox');
      box.innerHTML = `<div class="row" style="justify-content: space-between"><b>Acompte – devis ${esc(q.number)}</b><b>${euro(created.amount_cents)}</b></div><div id="pe" style="min-height: 120px"></div><button class="btn" id="payb">Payer ${euro(created.amount_cents)}</button><span class="small">Paiement sécurisé par Stripe. Vendeur : BELANIM.FR.</span>`;
      const elements = stripe.elements({ clientSecret: created.client_secret, appearance: { theme: 'night', variables: { colorPrimary: '#e30d24', fontFamily: 'Inter, system-ui, sans-serif' } } });
      elements.create('payment', { layout: 'tabs', wallets: { applePay: 'auto', googlePay: 'auto' } }).mount('#pe');
      document.getElementById('payb').onclick = async (ev2) => {
        const pb = ev2.currentTarget; pb.disabled = true;
        try { sessionStorage.setItem('myevent.dep', token); } catch (err) { /* stockage indisponible */ }
        const { error: perr } = await stripe.confirmPayment({ elements, redirect: 'if_required', confirmParams: { return_url: `${SITE}/#/devis/${token}` } });
        try { sessionStorage.removeItem('myevent.dep'); } catch (err) { /* stockage indisponible */ }
        if (perr) { pb.disabled = false; return toast(perr.message || 'Paiement refusé', true); }
        const r = await payCall('acompte_confirmer', { token }).catch(err => ({ ok: false, err }));
        if (!r.ok) { pb.disabled = false; return toast(r.err?.message || 'Le paiement n’a pas abouti', true); }
        toast('Acompte reçu, merci ! Votre date est réservée.'); viewQuoteClient(token);
      };
    } catch (err) { toast(err.message, true); cb.disabled = false; }
  };
}


// ---------------------------------------------------------------- archives et suppression
// Fenêtre de confirmation intégrée à la page (les fenêtres du navigateur peuvent être bloquées, surtout sur iPhone)
function confirmBox({ title, text, word, button }) {
  return new Promise((resolve) => {
    const box = document.createElement('div');
    box.className = 'modal';
    box.innerHTML = `<div class="card modal-card" role="dialog" aria-modal="true" aria-labelledby="mtitle">
      <b id="mtitle" class="t" style="font-size: 18px">${esc(title)}</b>
      <p class="muted" style="font-size: 14px">${text}</p>
      ${word ? `<label class="lbl" for="mword">Pour confirmer, tapez <b style="color: #fff">${esc(word)}</b></label><input id="mword" class="fld" autocomplete="off" autocapitalize="characters">` : ''}
      <div class="grid2"><button type="button" class="btn ghost" id="mno">Annuler</button><button type="button" class="btn" id="myes"${word ? ' disabled' : ''}>${esc(button)}</button></div></div>`;
    document.body.appendChild(box);
    const yes = box.querySelector('#myes'), inp = box.querySelector('#mword');
    if (inp) { inp.oninput = () => { yes.disabled = inp.value.trim().toUpperCase() !== word; }; setTimeout(() => inp.focus(), 50); }
    const close = (v) => { box.remove(); resolve(v); };
    box.querySelector('#mno').onclick = () => close(false);
    yes.onclick = () => close(true);
    box.onclick = (e) => { if (e.target === box) close(false); };
  });
}
async function deleteEvent(ev) {
  const ok = await confirmBox({ title: 'Supprimer définitivement ?', word: 'SUPPRIMER', button: 'Supprimer',
    text: `« ${esc(ev.title)} » et tout ce qui s’y rattache (fiche du client, échanges, demandes des invités, devis) seront effacés. Cette action est irréversible.` });
  if (!ok) return false;
  const { error } = await sb.from('events').delete().eq('id', ev.id);
  if (error) { await confirmBox({ title: 'Suppression impossible', text: esc(error.message), button: 'Compris' }); return false; }
  toast('Événement supprimé'); go('/dj'); return true;
}
async function viewDJArchives() {
  const { data: evs, error } = await sb.from('events').select('*, quotes(number,status,deposit_status,created_at)').not('archived_at', 'is', null).order('event_date', { ascending: false });
  if (error) throw error;
  render(`${top('Archives', '/dj')}<main class="main">
    <p class="muted">Événements retirés de vos listes. Rien n’est effacé : vous pouvez les consulter, les restaurer ou les supprimer.</p>
    ${evs.length ? `<ul class="list">${evs.map(e => { const q = [...(e.quotes || [])].sort((a, b) => b.created_at.localeCompare(a.created_at))[0]; return `<li class="card" style="display: flex; flex-direction: column; gap: 8px">
      <a href="#/dj/e/${e.id}" style="text-decoration: none; display: flex; flex-direction: column; gap: 4px"><span class="row" style="justify-content: space-between"><b>${esc(e.title)}</b>${quoteBadge(q)}</span><span class="small">${esc(e.event_type)} · ${fmtShort(e.event_date)}${q ? ' · devis ' + esc(q.number) : ''} · archivé le ${fmtShort(e.archived_at.slice(0, 10))}</span></a>
      <div class="grid2"><button class="btn ghost sm" data-res="${e.id}">Restaurer</button>${q && (q.status === 'signe' || q.deposit_status === 'paye' || q.deposit_status === 'virement') ? '<span class="small" style="align-self: center">Signé : conservé</span>' : `<button class="btn ghost sm" data-del="${e.id}" style="color: var(--rouge-clair)">Supprimer</button>`}</div></li>`; }).join('')}</ul>`
      : '<div class="card"><p class="muted">Aucun événement archivé.</p></div>'}
  </main>`);
  document.querySelectorAll('[data-res]').forEach(b => b.onclick = async () => { const { error: e } = await sb.from('events').update({ archived_at: null }).eq('id', b.dataset.res); if (e) return fail(e); toast('Événement restauré'); viewDJArchives(); });
  document.querySelectorAll('[data-del]').forEach(b => b.onclick = () => deleteEvent(evs.find(e => e.id === b.dataset.del)));
}
async function viewQuoteRegister() {
  const { data: qs, error } = await sb.from('quotes').select('id,number,status,deposit_status,total_cents,signed_total_cents,created_at,data,events(id,title,event_date,archived_at)').order('number', { ascending: false });
  if (error) throw error;
  let filter = 'tous';
  const draw = () => {
    const list = qs.filter(q => filter === 'tous' || (filter === 'acompte' ? (q.deposit_status === 'paye' || q.deposit_status === 'virement') : q.status === filter));
    const sum = list.reduce((s, q) => s + (q.signed_total_cents ?? q.total_cents ?? 0), 0);
    render(`${top('Registre des devis', '/dj')}<main class="main">
      <div class="chips">${[['tous', 'Tous'], ['brouillon', 'Brouillons'], ['envoye', 'Envoyés'], ['signe', 'Signés'], ['acompte', 'Acompte reçu']].map(([v, l]) => `<label class="chip"><input type="radio" name="qf" value="${v}"${v === filter ? ' checked' : ''}>${l}</label>`).join('')}</div>
      <p class="small">${list.length} devis · total ${euro(sum)}</p>
      ${list.length ? `<ul class="list">${list.map(q => `<li><a class="card" href="#/dj/e/${q.events?.id}/devis/4" style="display: flex; flex-direction: column; gap: 4px; text-decoration: none">
        <span class="row" style="justify-content: space-between"><b>N° ${esc(q.number)}</b>${quoteBadge(q)}</span>
        <span class="small">${esc(q.data?.client?.noms || q.events?.title || '')} · ${esc(q.data?.essentiel?.type || '')} du ${fmtShort(q.events?.event_date)}${q.events?.archived_at ? ' · <span style="color: var(--or)">archivé</span>' : ''}</span>
        <span class="small" style="color: #fff">${euro(q.signed_total_cents ?? q.total_cents ?? 0)}</span></a></li>`).join('')}</ul>` : '<div class="card"><p class="muted">Aucun devis.</p></div>'}
    </main>`);
    document.querySelectorAll('input[name="qf"]').forEach(r => r.onchange = () => { filter = r.value; draw(); });
  };
  draw();
}

// ---------------------------------------------------------------- démarrage
sb.auth.onAuthStateChange((evt) => { if (evt === 'SIGNED_OUT') { S.user = null; S.profile = null; S.event = null; } });
window.addEventListener('hashchange', router);
(async () => {
  try { await loadSession(); } catch (e) { fail(e); }
  router();
})();
