// My Event by BELANIM.FR — réveil quotidien de la base Supabase
// L'offre gratuite de Supabase met en pause un projet resté inactif 7 jours :
// une petite lecture chaque jour suffit à le garder actif. Fonction planifiée (aucun appel public).
import { SUPABASE_URL } from '../../js/config.js';

export default async () => {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) { console.error('reveil : SUPABASE_SECRET_KEY manquante'); return; }
  const r = await fetch(`${SUPABASE_URL}/rest/v1/events?select=id&limit=1`, {
    headers: { apikey: key, ...(key.startsWith('eyJ') ? { Authorization: 'Bearer ' + key } : {}) },
  });
  console.log('reveil : Supabase a répondu', r.status);
};

export const config = { schedule: '17 6 * * *' }; // tous les jours à 6 h 17 (UTC)
