// Rubriques de la fiche, reprises de la feuille de route DJ de BELANIM.FR.
// Types : text, email, tel, date, time, number, textarea, choice (un choix),
// multi (plusieurs choix), toggle (oui/non), songs (liste de titres), timeline (déroulé).
// material: true = matériel, verrouillé à la signature du devis.

export const SECTIONS = [
  {
    id: 'general', title: 'Mon événement', icon: 'heart',
    intro: 'Les informations générales de votre événement.',
    fields: [
      { key: 'noms', label: 'Noms', type: 'text' },
      { key: 'prenoms', label: 'Prénoms', type: 'text' },
      { key: 'email', label: 'E-mail', type: 'email' },
      { key: 'lieu', label: 'Lieu / adresse', type: 'textarea' },
      { key: 'contact_initial', label: 'Contact initial (nom et téléphone)', type: 'text' },
      { key: 'contact_jour_j', label: 'Contact le jour J (nom et téléphone)', type: 'text' },
      { key: 'invites', label: "Nombre d'invités approximatif", type: 'number' },
      { key: 'age_moyen', label: 'Moyenne d’âge approximative', type: 'number' },
      { key: 'enfants', label: "Nombre d'enfants", type: 'number' },
    ],
  },
  {
    id: 'logistique', title: 'Logistique', icon: 'truck',
    intro: 'Les horaires et l’organisation technique sur place.',
    fields: [
      { key: 'heure_arrivee', label: 'Heure d’arrivée du DJ (minimum 2 h avant l’événement)', type: 'time' },
      { key: 'heure_fin', label: 'Heure de fin de prestation (1 h de démontage ensuite)', type: 'time' },
      { key: 'equipement_lieu', label: 'Équipement fourni par le lieu', type: 'multi', options: ['Sono', 'Lumières', 'Rien'] },
      { key: 'espace_scenique', label: 'Espace scénique / dimensions', type: 'text' },
      { key: 'repas_dj', label: 'Repas du DJ', type: 'choice', options: ['Plateau prestataire', 'Invité', 'Hors période'] },
      { key: 'prises_de_vue', label: 'Prises de vue pendant la soirée', type: 'choice', options: ['Accord', 'Refus'] },
      { key: 'mauvais_temps', label: 'Version mauvais temps', type: 'textarea' },
    ],
  },
  {
    id: 'animations', title: 'Animations & matériel', icon: 'mic',
    intro: 'Micros, effets spéciaux et animations.',
    fields: [
      { key: 'micros_discours', label: 'Micros sans fil pour les discours', type: 'number', material: true },
      { key: 'micro_intervenants', label: 'Micro pour d’autres intervenants', type: 'toggle', material: true },
      { key: 'etincelles', label: 'Étincelles froides', type: 'toggle', material: true },
      { key: 'fumee_lourde', label: 'Machine à fumée lourde', type: 'toggle', material: true },
      { key: 'videoprojecteur', label: 'Vidéoprojecteur à sonoriser', type: 'toggle', material: true },
      { key: 'blind_test', label: 'Blind test personnalisé', type: 'choice', options: ['Musical', 'Sur l’événement', 'Pas de blind test'] },
    ],
  },
  {
    id: 'deroule', title: 'Déroulé de la soirée', icon: 'clock',
    intro: 'Les moments clés, dans l’ordre. Indiquez la musique souhaitée pour chacun.',
    fields: [
      { key: 'moments', label: 'Chronologie', type: 'timeline' },
    ],
  },
  {
    id: 'musique', title: 'Musique', icon: 'music',
    intro: 'Vos goûts musicaux pour une soirée qui vous ressemble.',
    fields: [
      { key: 'style', label: 'Style général souhaité', type: 'multi', options: ['Généraliste', 'Années 80', 'Années 90-2000', 'Latino', 'Électro', 'Rock', 'Rap / RnB', 'Variété française'] },
      { key: 'trois_titres', label: '3 titres pour vous décrire', type: 'songs', max: 3 },
      { key: 'incontournables', label: 'Titres incontournables (à passer absolument)', type: 'songs' },
      { key: 'blacklist', label: 'Blacklist (à ne PAS diffuser)', type: 'songs' },
      { key: 'demandes_invites', label: 'Demandes des invités pendant la soirée', type: 'choice', options: ['Refus', 'Accord', 'Accord sous conditions'] },
      { key: 'conditions', label: 'Conditions (si accord sous conditions)', type: 'text' },
    ],
  },
];

export const SECTION_BY_ID = Object.fromEntries(SECTIONS.map(s => [s.id, s]));

export const STATUS = {
  a_remplir: { label: 'À compléter', cls: 'todo' },
  envoye: { label: 'En attente', cls: 'wait' },
  valide: { label: 'Validé', cls: 'ok' },
};

// Une valeur compte comme remplie si elle n'est pas vide
export function isFilled(v) {
  if (v === undefined || v === null || v === '') return false;
  if (Array.isArray(v)) return v.length > 0;
  return true;
}

export function sectionProgress(section, data) {
  const def = SECTION_BY_ID[section];
  const n = def.fields.length;
  const filled = def.fields.filter(f => isFilled(data?.[f.key])).length;
  return { n, filled };
}
