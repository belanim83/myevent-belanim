// My Event by BELANIM.FR — compte Spotify du DJ et playlist automatique de chaque soirée.
// Appel depuis l'espace DJ : POST /.netlify/functions/spotify  { action, ... }
// avec l'en-tête « Authorization: Bearer <jeton de session Supabase du DJ> ».
// Les lectures et écritures passent par Supabase avec ce jeton : les règles de sécurité
// (seul le compte DJ voit la connexion Spotify) s'appliquent donc aussi ici.
import { SUPABASE_URL, SUPABASE_KEY } from '../../js/config.js';

const ID = process.env.SPOTIFY_CLIENT_ID, SECRET = process.env.SPOTIFY_CLIENT_SECRET;
const SCOPES = 'playlist-modify-private playlist-modify-public';
const redirectUri = (req) => new URL('/.netlify/functions/spotify-retour', req.url).href;

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
class Err extends Error { constructor(status, msg) { super(msg); this.status = status; } }

// ---- Supabase (avec le jeton du DJ)
function db(jwt) {
  const h = { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + jwt, 'Content-Type': 'application/json' };
  const call = async (path, opt = {}) => {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...opt, headers: { ...h, ...(opt.headers || {}) } });
    const txt = await r.text();
    if (!r.ok) throw new Error(`Supabase ${r.status} : ${txt.slice(0, 200)}`);
    return txt ? JSON.parse(txt) : null;
  };
  return {
    one: async (path) => (await call(path))?.[0] || null,
    patch: (path, body) => call(path, { method: 'PATCH', body: JSON.stringify(body), headers: { Prefer: 'return=minimal' } }),
    upsert: (table, body) => call(table, { method: 'POST', body: JSON.stringify(body), headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } }),
  };
}
async function requireDJ(d) {
  const p = await d.one('profiles?select=role&role=eq.dj&limit=1');
  if (!p) throw new Err(403, 'Réservé au compte DJ');
}

// ---- Spotify
async function tokenRequest(params) {
  const r = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: 'Basic ' + Buffer.from(`${ID}:${SECRET}`).toString('base64') },
    body: new URLSearchParams(params),
  });
  const j = await r.json();
  if (!r.ok) throw new Err(502, 'Spotify refuse la connexion : ' + (j.error_description || j.error || r.status));
  return j;
}
async function accessToken(d) {
  const a = await d.one('spotify_auth?id=eq.1&select=*');
  if (!a?.refresh_token) throw new Err(409, 'Spotify n’est pas connecté. Connectez-le depuis l’espace DJ.');
  if (a.access_token && a.expires_at && new Date(a.expires_at) > new Date(Date.now() + 60000)) return a.access_token;
  const t = await tokenRequest({ grant_type: 'refresh_token', refresh_token: a.refresh_token });
  await d.patch('spotify_auth?id=eq.1', {
    access_token: t.access_token, expires_at: new Date(Date.now() + t.expires_in * 1000).toISOString(),
    ...(t.refresh_token ? { refresh_token: t.refresh_token } : {}), updated_at: new Date().toISOString(),
  });
  return t.access_token;
}
async function sp(tk, path, opt = {}) {
  const r = await fetch('https://api.spotify.com/v1' + path, { ...opt, headers: { Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json' } });
  const txt = await r.text();
  const j = txt ? JSON.parse(txt) : {};
  if (!r.ok) throw new Err(502, `Spotify (${r.status}) : ${j.error?.message || 'erreur'}`);
  return j;
}

// ---- Actions
const actions = {
  // Adresse de la page Spotify « Autoriser BELANIM.FR »
  async url(d, body, req) {
    if (!/^[A-Za-z0-9]{16,64}$/.test(body.state || '')) throw new Err(400, 'Paramètre invalide');
    const u = new URL('https://accounts.spotify.com/authorize');
    u.search = new URLSearchParams({ response_type: 'code', client_id: ID, scope: SCOPES, redirect_uri: redirectUri(req), state: body.state, show_dialog: 'true' });
    return { url: u.href };
  },
  // Retour de Spotify : on échange le code contre les jetons et on les range dans Supabase
  async echange(d, body, req) {
    if (!body.code) throw new Err(400, 'Code manquant');
    const t = await tokenRequest({ grant_type: 'authorization_code', code: body.code, redirect_uri: redirectUri(req) });
    const me = await sp(t.access_token, '/me');
    await d.upsert('spotify_auth', {
      id: 1, refresh_token: t.refresh_token, access_token: t.access_token,
      expires_at: new Date(Date.now() + t.expires_in * 1000).toISOString(),
      account_name: me.display_name || me.id, updated_at: new Date().toISOString(),
    });
    return { account: me.display_name || me.id };
  },
  async etat(d) {
    const a = await d.one('spotify_auth?id=eq.1&select=account_name,refresh_token');
    return { connected: !!a?.refresh_token, account: a?.account_name || null };
  },
  async deconnecter(d) {
    await d.patch('spotify_auth?id=eq.1', { refresh_token: null, access_token: null, expires_at: null, account_name: null });
    return { connected: false };
  },
  // Ajoute le titre d'une demande à la playlist de la soirée (créée au premier ajout)
  async ajouter(d, body) {
    if (!/^[0-9a-f-]{36}$/.test(body.request_id || '')) throw new Err(400, 'Demande invalide');
    const r = await d.one(`song_requests?id=eq.${body.request_id}&select=*`);
    if (!r) throw new Err(404, 'Demande introuvable');
    if (!r.spotify_track_id) throw new Err(422, 'Ce titre n’a pas été choisi dans Spotify : ajoutez-le à la main.');
    const ev = await d.one(`events?id=eq.${r.event_id}&select=id,title,event_type,event_date,spotify_playlist_id`);
    const tk = await accessToken(d);
    let pl = ev.spotify_playlist_id, created = false;
    if (!pl) {
      const date = new Date(ev.event_date + 'T12:00:00').toLocaleDateString('fr-FR');
      const p = await sp(tk, '/me/playlists', { method: 'POST', body: JSON.stringify({
        name: `${ev.title} – ${date} · BELANIM.FR`, public: false,
        description: `Demandes acceptées – ${ev.event_type} du ${date}. My Event by BELANIM.FR`,
      }) });
      pl = p.id; created = true;
      await d.patch(`events?id=eq.${ev.id}`, { spotify_playlist_id: pl });
    }
    if (!r.in_playlist) {
      await sp(tk, `/playlists/${pl}/items`, { method: 'POST', body: JSON.stringify({ uris: ['spotify:track:' + r.spotify_track_id] }) });
      await d.patch(`song_requests?id=eq.${r.id}`, { in_playlist: true });
    }
    return { playlist_id: pl, playlist_url: 'https://open.spotify.com/playlist/' + pl, created };
  },
};

export default async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'Méthode non autorisée' });
  if (!ID || !SECRET) return json(500, { error: 'Clés Spotify absentes dans Netlify' });
  const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!jwt) return json(401, { error: 'Connexion requise' });
  let body;
  try { body = await req.json(); } catch { return json(400, { error: 'Requête invalide' }); }
  const fn = actions[body.action];
  if (!fn) return json(400, { error: 'Action inconnue' });
  try {
    const d = db(jwt);
    await requireDJ(d);
    return json(200, await fn(d, body, req));
  } catch (e) {
    console.error(e);
    return json(e.status || 500, { error: e.message });
  }
};
