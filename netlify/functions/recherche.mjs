// My Event by BELANIM.FR — recherche de titres (invités et clients)
// Appel : /.netlify/functions/recherche?q=texte  ou  ?q=https://open.spotify.com/track/...
// Spotify si SPOTIFY_CLIENT_ID et SPOTIFY_CLIENT_SECRET sont réglés dans Netlify,
// sinon (ou en cas de panne Spotify) recherche de secours sur Deezer.

let token = null, tokenExp = 0;

async function spotifyToken() {
  const id = process.env.SPOTIFY_CLIENT_ID, secret = process.env.SPOTIFY_CLIENT_SECRET;
  if (!id || !secret) return null;
  if (token && Date.now() < tokenExp) return token;
  const r = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: 'Basic ' + Buffer.from(`${id}:${secret}`).toString('base64') },
    body: 'grant_type=client_credentials',
  });
  if (!r.ok) throw new Error('Spotify token ' + r.status);
  const j = await r.json();
  token = j.access_token; tokenExp = Date.now() + (j.expires_in - 60) * 1000;
  return token;
}

const fromSpotify = (t) => ({
  source: 'spotify', id: t.id, title: t.name,
  artist: (t.artists || []).map(a => a.name).join(', '),
  cover: t.album?.images?.at(-2)?.url || t.album?.images?.[0]?.url || null,
  url: t.external_urls?.spotify || `https://open.spotify.com/track/${t.id}`,
});

async function spotify(q) {
  const tk = await spotifyToken();
  if (!tk) return null;
  const h = { Authorization: 'Bearer ' + tk };
  const link = q.match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?track\/([A-Za-z0-9]{22})/) || q.match(/^spotify:track:([A-Za-z0-9]{22})$/);
  if (link) {
    const r = await fetch(`https://api.spotify.com/v1/tracks/${link[1]}?market=FR`, { headers: h });
    if (!r.ok) throw new Error('Spotify track ' + r.status);
    return [fromSpotify(await r.json())];
  }
  const r = await fetch(`https://api.spotify.com/v1/search?type=track&market=FR&limit=8&q=${encodeURIComponent(q)}`, { headers: h });
  if (!r.ok) throw new Error('Spotify search ' + r.status);
  const j = await r.json();
  return (j.tracks?.items || []).map(fromSpotify);
}

async function deezer(q) {
  if (/open\.spotify\.com|^spotify:/.test(q)) return []; // un lien Spotify ne se cherche pas sur Deezer
  const r = await fetch(`https://api.deezer.com/search?limit=8&q=${encodeURIComponent(q)}`);
  if (!r.ok) throw new Error('Deezer ' + r.status);
  const j = await r.json();
  return (j.data || []).map(t => ({
    source: 'deezer', id: String(t.id), title: t.title, artist: t.artist?.name || '',
    cover: t.album?.cover_medium || null, url: t.link || null,
  }));
}

const json = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': status === 200 ? 'public, max-age=300' : 'no-store' },
});

export default async (req) => {
  const q = (new URL(req.url).searchParams.get('q') || '').trim();
  if (q.length < 2) return json(200, { results: [] });
  if (q.length > 200) return json(400, { error: 'Recherche trop longue' });
  try {
    const res = await spotify(q);
    if (res) return json(200, { source: 'spotify', results: res });
  } catch (e) { console.error(e.message); }
  try {
    return json(200, { source: 'deezer', results: await deezer(q) });
  } catch (e) {
    console.error(e.message);
    return json(502, { error: 'Recherche indisponible' });
  }
};
