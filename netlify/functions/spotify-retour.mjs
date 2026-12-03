// Retour de Spotify après « Autoriser » : renvoie vers l'espace DJ, qui termine la connexion.
export default async (req) => {
  const p = new URL(req.url).searchParams;
  const q = new URLSearchParams();
  for (const k of ['code', 'state', 'error']) if (p.get(k)) q.set(k, p.get(k).slice(0, 1000));
  return new Response(null, { status: 302, headers: { Location: '/#/dj/spotify?' + q.toString(), 'Cache-Control': 'no-store' } });
};
