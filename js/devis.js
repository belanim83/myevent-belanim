// My Event by BELANIM.FR — devis : catalogue, calculs et document (4 pages, imprimable en PDF)

export const DJ = {
  name: 'M. Christophe Bellanger', short: 'Monsieur Christophe Bellanger', phone: '06 31 40 53 61',
  email: 'contact@belanim.fr', siret: '92512156800016', city: 'Saint-Mandrier-sur-Mer', rcpro: 'RCPHX003033',
  iban: 'FR76 1910 6000 1643 6860 1271 012', ibanHolder: 'M. BELLANGER Christophe', bank: 'Crédit Agricole',
};
export const EVENT_TYPES = ['Mariage', 'Anniversaire', 'Soirée d’entreprise', 'Soirée privée', 'Autre'];
export const SOURCES = ['Contact personnel', 'Site internet belanim.fr', 'Instagram', 'Facebook', 'Bouche-à-oreille', 'Mariages.net', 'Autre'];
export const CIVILITES = ['Madame', 'Monsieur', 'Madame et Monsieur', 'Société'];

// Catalogue : {public}, {date}, {debut}, {fin}, {heures}, {lieu} sont remplacés automatiquement
export const CATALOGUE = [
  { id: 'dj', label: 'Prestation DJ', pu: 75, qty: 8, on: true, mode: 'horaire', forfait: 600,
    text: 'Préparation (matérielle, musicale et séquentielle),\nDéplacement et Prestation de sonorisation\npour un public inférieur à {public} personnes le {date}\nde {debut} à {fin} ({heures} heures).\nPrésence en régie et animation(s) selon accord avec le client.' },
  { id: 'sono', label: 'Matériel de sonorisation pour la soirée', pu: 250, qty: 1, on: true,
    text: 'Matériel de sonorisation pour la soirée\nInstallation et sécurisation\nd’un système son professionnel avec régie DJ,\ndimensionné pour le lieu et un public inférieur à {public} personnes,\npour sonorisation de la soirée dansante.\n1 système amplifié 2.1 × 1300 W RMS\n\nInstallation en {lieu}' },
  { id: 'lumiere', label: 'Éclairage soirée dansante', pu: 250, qty: 1, on: true,
    text: 'Installation et sécurisation d’un système d’éclairage\npour soirée dansante.\nPublic inférieur à {public} personnes.\nPack lumière minimal inclus : 4 Lyres sur Totem / 1 « Machine à fumée »\n/ 2 Barres Led / 7 Éclairages déplaçables autonomes\n\nGestion de l’ambiance lumineuse, sans fil, pendant la prestation.' },
  { id: 'micro', label: 'Micro HF', pu: 50, qty: 1, on: true, offert: true,
    text: '1 Micro HF (sans fil) à disposition du client durant la soirée' },
  { id: 'appli', label: 'Application My Event', pu: 0, qty: 1, on: true, inclus: true,
    text: 'Gestion en ligne de votre évènement par l’application « My Event by BELANIM.FR » :\npréparation de la soirée, déroulé, musique, échanges avec le DJ' },
  { id: 'cocktail', label: 'Sonorisation cocktail (espace séparé)', pu: 150, qty: 1, on: false, option: true, preselect: true,
    text: 'Sonorisation de type cocktail sur un espace séparé du lieu de réception :\ninstallation et sécurisation d’un système son en colonne 1000 W RMS et 2 micros sans fil,\ndimensionné pour un cocktail de {public} personnes.' },
  { id: 'etincelles', label: 'Étincelles froides', pu: 75, qty: 1, on: true, option: true, text: 'OPTION : 2 Machines / Fontaines à étincelles froides' },
  { id: 'blindtest', label: 'Blind test personnalisé', pu: 75, qty: 1, on: true, option: true, text: 'OPTION : Animation Blind Test numérique 100 % personnalisé : questions créées spécialement pour votre évènement (vos photos, anecdotes, musiques…), et non un blind test standard' },
  { id: 'fumee', label: 'Fumée lourde', pu: 250, qty: 1, on: true, option: true, text: 'OPTION : Machine à fumée « lourde »' },
];

export const NOTES = [
  { id: 'assurance', on: true, fixed: true, text: `Attestation d’assurance Responsabilité Civile Pro N°${DJ.rcpro}.` },
  { id: 'decret', on: true, text: 'Conformément au Décret n° 2017-1244 du 7 août 2017 relatif à la prévention des risques liés aux bruits et aux sons amplifiés, nous nous engageons à ne pas dépasser le volume demandé inscrit sur l’appareil DB-mètre installé par vos soins.' },
  { id: 'electricite', on: true, text: 'L’électrification du lieu est garantie aux normes NF C 15-100 et fournie par le garant du lieu de réception durant la prestation dans son intégralité.' },
  { id: 'domaine', on: true, text: 'En cas de mise à disposition de matériel par le domaine, BELANIM.FR se décharge de toute responsabilité liée à l’état du matériel existant et sur son fonctionnement intégral.' },
  { id: 'installation', on: true, text: 'L’installation du matériel débute 2 heures avant le début de prestation. Le démontage de l’installation dure 1 heure après la fin de prestation.' },
  { id: 'heuresup', on: true, text: 'L’heure supplémentaire peut être vue sur place. Celle-ci sera facturée 100 € TTC/h si animation requise ; le matériel peut cependant être utilisé en heure supplémentaire sans animation DJ, avec playlist mixée/préparée, pour 25 €/h TTC.' },
  { id: 'abri', on: true, text: 'Si la prestation se déroule en extérieur, l’abri de la régie son et lumière sera à votre charge. Si la prestation se déroule en intérieur, l’emplacement sera convenu lors de notre (nos) rencontre(s) au préalable de l’évènement. Les rencontres client/DJ se localiseront sur l’aire toulonnaise.' },
  { id: 'repas', on: true, text: '1 repas DJ est prévu dans la prestation par le client.' },
];

// ---------------------------------------------------------------- données d'un nouveau devis
export function newQuoteData(ev) {
  return {
    essentiel: { type: ev?.event_type || 'Mariage', date: ev?.event_date || '', lieu: ev?.venue || '', debut: '18:00', fin: '02:00', public: 120, interieur: 'intérieur', source: 'Contact personnel' },
    client: { civilite: 'Madame et Monsieur', noms: '', dest_civilite: 'Madame', dest_nom: '', tel: '', email: ev?.client_email || '', adresse: '', cp_ville: '', siret: '' },
    lines: CATALOGUE.map(l => ({ id: l.id, label: l.label, pu: l.pu, qty: l.qty, on: l.on, offert: !!l.offert, option: !!l.option, preselect: !!l.preselect, inclus: !!l.inclus, mode: l.mode, forfait: l.forfait })),
    notes: NOTES.map(n => ({ id: n.id, on: n.on })),
    note_libre: '',
    deposit_pct: 30,
    validite_jours: 15,
  };
}

// ---------------------------------------------------------------- calculs
export function hoursBetween(a, b) {
  if (!/^\d\d:\d\d$/.test(a || '') || !/^\d\d:\d\d$/.test(b || '')) return 0;
  const [h1, m1] = a.split(':').map(Number), [h2, m2] = b.split(':').map(Number);
  let d = (h2 * 60 + m2) - (h1 * 60 + m1); if (d <= 0) d += 24 * 60;
  return Math.round(d / 30) / 2;
}
// Ligne prête à afficher (prix, quantité, montant) d'après les réglages
export function lineCalc(l, d) {
  const cat = CATALOGUE.find(c => c.id === l.id) || {};
  let pu = Number(l.pu) || 0, qty = Number(l.qty) || 0;
  if (l.id === 'dj') {
    if (l.mode === 'forfait') { pu = Number(l.forfait) || 0; qty = 1; }
    else { qty = hoursBetween(d.essentiel.debut, d.essentiel.fin) || qty; }
  }
  if (l.option && !qty) qty = 1;
  const amount = Math.round(pu * 100) * qty;
  if (l.inclus) pu = 0;
  return { ...l, label: cat.label || l.label, pu, qty, amount: l.inclus ? 0 : amount, text: fill(l.text ?? cat.text ?? l.label, d) };
}
export function quoteLines(d) { return (d.lines || []).filter(l => l.on).map(l => lineCalc(l, d)); }
// Options cochées d'office (« retirables ») : comptées tant que le client ne les retire pas
export const defaultOptions = (d) => quoteLines(d).filter(l => l.option && l.preselect).map(l => l.id);
export function quoteTotal(d, options = defaultOptions(d)) {
  return quoteLines(d).filter(l => !l.offert && (!l.option || options.includes(l.id))).reduce((s, l) => s + l.amount, 0);
}
// Avant enregistrement : prix et quantité effectifs (cpu, cqty) pour que le serveur calcule le même total
export function withComputed(d) {
  return { ...d, lines: (d.lines || []).map(l => { const c = lineCalc(l, d); return { ...l, cpu: c.pu, cqty: c.qty }; }) };
}

const pad = (n) => String(n).padStart(2, '0');
export const frDate = (iso) => iso ? new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR') : '';
const hFr = (t) => t ? t.replace(':', 'h') : '';
function fill(t, d) {
  const e = d.essentiel || {};
  return String(t).replace(/\{public\}/g, e.public || '…').replace(/\{date\}/g, frDate(e.date) || '…')
    .replace(/\{debut\}/g, hFr(e.debut) || '…').replace(/\{fin\}/g, hFr(e.fin) || '…')
    .replace(/\{heures\}/g, pad(hoursBetween(e.debut, e.fin)).replace('.5', 'h30')).replace(/\{lieu\}/g, e.interieur || 'intérieur');
}
export const euro = (cents) => (cents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
export const objet = (d) => `${d.essentiel.type === 'Soirée d’entreprise' ? 'Évènement professionnel' : 'Évènement privé'} – ${d.essentiel.type}`;
export const quoteName = (number, d) => `DEVIS N° ${number} – ${d.essentiel.type} ${d.essentiel.date ? d.essentiel.date.split('-').reverse().join('') : ''}`.trim();

// Montant en lettres (euros et centimes)
const U = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize'];
const T = { 20: 'vingt', 30: 'trente', 40: 'quarante', 50: 'cinquante', 60: 'soixante' };
function below100(n) {
  if (n <= 16) return U[n];
  if (n < 20) return 'dix-' + U[n - 10];
  if (n < 70) { const t = Math.floor(n / 10) * 10, u = n % 10; return T[t] + (u === 0 ? '' : u === 1 ? '-et-un' : '-' + U[u]); }
  if (n < 80) return n === 71 ? 'soixante-et-onze' : 'soixante-' + below100(n - 60);
  if (n === 80) return 'quatre-vingts';
  return 'quatre-vingt-' + below100(n - 80);
}
function below1000(n) {
  const c = Math.floor(n / 100), r = n % 100;
  const head = c === 0 ? '' : c === 1 ? 'cent' : U[c] + '-cent' + (r === 0 ? 's' : '');
  return [head, r ? below100(r) : ''].filter(Boolean).join('-');
}
export function inWords(n) {
  if (n === 0) return 'zéro';
  const th = Math.floor(n / 1000), r = n % 1000;
  const a = th === 0 ? '' : th === 1 ? 'mille' : below1000(th).replace(/(cent|vingt)s$/, '$1') + '-mille';
  return [a, r ? below1000(r) : ''].filter(Boolean).join('-');
}
export function amountWords(cents) {
  const e = Math.floor(cents / 100), c = cents % 100;
  const s = `${inWords(e)} euro${e > 1 ? 's' : ''}` + (c ? ` et ${inWords(c)} centime${c > 1 ? 's' : ''}` : '');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ---------------------------------------------------------------- document (4 pages A4)
const E = (v) => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const br = (t) => E(t).replace(/\n/g, '<br>');
// q = { number, data, created_at, status, signed_at, signed_by, client_choices, sign_method }
export function quoteDocument(q, CGV) {
  const d = q.data, e = d.essentiel, c = d.client;
  const created = (q.created_at ? new Date(q.created_at) : new Date()).toLocaleDateString('fr-FR');
  const lines = quoteLines(d), base = lines.filter(l => !l.option), opts = lines.filter(l => l.option);
  const total = quoteTotal(d);
  const signed = q.status === 'signe';
  const chosen = signed ? (q.client_choices?.options || []) : defaultOptions(d);
  const picked = (l) => chosen.includes(l.id);
  const salut = c.civilite === 'Madame' ? 'Madame' : c.civilite === 'Monsieur' ? 'Monsieur' : 'Madame, Monsieur';
  const notes = (d.notes || []).filter(n => n.on).map(n => NOTES.find(x => x.id === n.id)?.text).filter(Boolean);
  const box = (on) => `<span class="qbox">${on ? '✓' : ''}</span>`;
  const head = `<div class="qhead"><img src="/icons/logo-devis.png" alt="BELANIM.FR" class="qlogo"><div class="qobj"><b>${E(objet(d))}</b><br>${E(e.lieu)}</div></div>`;
  return `<div class="qdoc">
  <section class="qpage">
    <div class="qtop"><div class="qtags">DJ<br>ÉCLAIRAGE<br>ANIMATION<br>SONORISATION<br>PRESTATION SUR MESURE</div><img src="/icons/logo-devis.png" alt="BELANIM.FR" class="qlogo"></div>
    <div class="qright"><p>${E(DJ.city)}, le ${created}</p><p><u>À l’attention de :</u><br><b>${E(c.noms)}</b>${c.adresse ? `<br>${E(c.adresse)}` : ''}${c.cp_ville ? `<br>${E(c.cp_ville)}` : ''}</p>${c.siret ? `<p>Siret : ${E(c.siret)}</p>` : ''}</div>
    <table class="qinfo">
      <tr><th>N/REF :</th><td colspan="3">${E(q.number)}</td></tr>
      <tr><th>Lieu :</th><td colspan="3">${E(e.lieu)}</td></tr>
      <tr><th>Demande devis :</th><td colspan="3">${E(e.source)}</td></tr>
      <tr><th>Objet :</th><td colspan="3">${E(objet(d))}</td></tr>
      <tr><th>Prestation suivie par :</th><td>${E(DJ.name)}</td><td>Tél. Port :<br>Mail :</td><td>${E(DJ.phone)}<br>${E(DJ.email)}</td></tr>
      <tr><th>Destinataire du devis :</th><td>${E(c.dest_civilite === 'Monsieur' ? 'M.' : c.dest_civilite === 'Madame' ? 'Mme' : '')} ${E(c.dest_nom)}</td><td>Tél. Port :<br>Mail :</td><td>${E(c.tel)}<br>${E(c.email)}</td></tr>
    </table>
    <div class="qletter"><p>${salut},</p><p>Veuillez trouver ci-après ma meilleure proposition de prix ainsi que mes conditions générales de vente concernant l’évènement cité en objet.</p><p>Vous en souhaitant bonne réception,</p><p>Je vous prie d’agréer, ${salut}, l’assurance de ma considération distinguée.</p></div>
    <div class="qsign-dj">${E(DJ.short)}<br><b>BELANIM.FR</b><br><small>Entreprise Individuelle SIRET : ${E(DJ.siret)}</small></div>
    <div class="qfoot">Devis N° ${E(q.number)} · page 1/4</div>
  </section>
  <section class="qpage">
    ${head}
    <table class="qlines">
      <thead><tr><th>Réf</th><th>LOT A – Forfait global</th><th>P.U.</th><th>Qté</th><th>Montant</th></tr></thead>
      <tbody>${[...base, ...opts].map((l, i) => `<tr${l.option ? ' class="qopt"' : ''}><td>${i + 1}</td><td>${br(l.text)}</td><td>${l.inclus ? '' : euro(Math.round(l.pu * 100))}</td><td>${l.inclus ? '' : l.option ? (signed ? (picked(l) ? 1 : 0) : l.preselect ? '1 *' : 'option') : String(l.qty).replace('.', ',')}</td><td>${l.inclus ? 'Inclus' : l.offert ? 'Offert' : l.option ? (picked(l) ? euro(l.amount) : '–') : euro(l.amount)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td colspan="4">MONTANT TTC LOT A${opts.some(l => !l.preselect) ? ' (hors options)' : ''}</td><td>${euro(total)}</td></tr></tfoot>
    </table>
    ${opts.some(l => l.preselect) ? '<p class="qsmall">* Inclus dans le montant, le client peut le retirer à la signature.</p>' : ''}
    <ul class="qnotes">${notes.map(t => `<li>${E(t)}</li>`).join('')}${d.note_libre ? `<li>${br(d.note_libre)}</li>` : ''}<li>TVA non applicable, art. 293 B du Code général des impôts.</li></ul>
    <div class="qfoot">Devis N° ${E(q.number)} · page 2/4</div>
  </section>
  <section class="qpage">
    <div class="qrow"><span><b>N° Devis :</b> ${E(q.number)}</span><span><b>Devis établi le</b> ${created}</span></div>
    <h2 class="qtitle">PROPOSITION COMMERCIALE</h2><p class="qcenter">${E(objet(d))}</p>
    <img src="/icons/logo-devis.png" alt="" class="qlogo qmid">
    <table class="qprop"><thead><tr><th>Choix</th><th>Version</th><th>Montant</th></tr></thead><tbody>
      <tr><td>${box(true)}</td><td><b>Montant total TTC LOT A</b><br><small>(${amountWords(total)})</small></td><td><b>${euro(total)}</b></td></tr>
      ${opts.map(l => `<tr><td>${box(picked(l))}</td><td>${l.preselect ? `${E(l.label)} <small>(inclus, peut être retiré)</small>` : `Option : ${E(l.label)}`}</td><td>${l.preselect ? '' : '+ '}${euro(l.amount)}</td></tr>`).join('')}
      ${signed && q.signed_total_cents != null ? `<tr><td></td><td><b>Total retenu</b><br><small>(${amountWords(q.signed_total_cents)})</small></td><td><b>${euro(q.signed_total_cents)}</b></td></tr>` : ''}
    </tbody></table>
    <p class="qcheck">${box(signed && q.client_choices?.photo)} J’autorise, en cochant cette case, les prises de vues numériques durant la soirée, par le DJ, à des fins de communication au nom de BELANIM.FR.</p>
    <p class="qcheck">${box(signed && q.client_choices?.cgv)} En cochant cette case, je reconnais avoir lu les observations générales page 2/4 et les conditions générales de vente et de prestations situées à la page 4/4 de ce présent devis.</p>
    <p class="qdep">Acompte de ${d.deposit_pct || 30} % à la signature : <b>la date n’est réservée qu’à réception de l’acompte.</b></p>
    <div class="qsigns"><div><b>Signature Client :</b><br><small>(Précédée de la mention « Bon pour accord »)</small>${signed ? `<p class="qsigned">Bon pour accord<br>${E(q.signed_by || '')}<br><small>${q.sign_method === 'pdf' ? 'Signé sur PDF' : 'Signé électroniquement'} le ${new Date(q.signed_at).toLocaleString('fr-FR')}</small></p>` : '<div class="qsignzone"></div>'}</div>
      <div><b>Signature Prestataire :</b><p class="qsigned">Bon pour accord,<br>Signé BELANIM.FR</p></div></div>
    <div class="qfoot">Devis N° ${E(q.number)} · page 3/4</div>
  </section>
  <section class="qpage qcgv">
    <h2 class="qtitle">Conditions générales de vente et de prestations</h2>
    ${CGV.map(([k, t]) => k === 'h' ? `<h3>${E(t)}</h3>` : `<p>${br(t)}</p>`).join('')}
    <div class="qfoot">Devis N° ${E(q.number)} · page 4/4</div>
  </section>
</div>`;
}

export const CGV = [
 [
  "h",
  "1) Généralités"
 ],
 [
  "p",
  "1.1) Les présentes conditions générales ont pour objet de régler les relations entre BELANIM.FR, fournisseur du matériel et des prestations définies aux conditions particulières et son Client, qui passe commande de ces matériels et prestations. Ces conditions générales,figurant au verso de l'offre de BELANIM.FR ,ne peuvent être complétées ou modifiées que par les conditions particulières figurant dans l'offre de BELANIM.FR.Elles prévalent sur toutes conditions d'achat du Client sauf dérogation formelle et expresse de BELANIM.FR"
 ],
 [
  "p",
  "1.2) Le Contrat est constitué des documents contractuels suivants, énumérés par ordre de priorité :"
 ],
 [
  "p",
  "a)  L’offre de BELANIM.FR et les éventuelles conditions particulières ;"
 ],
 [
  "p",
  "b)  Les présentes conditions générales de vente et de prestations ;"
 ],
 [
  "p",
  "c)  La commande du Client."
 ],
 [
  "p",
  "1.3) La présente offre est valable 15 jours à compter de la date d'émission du devis, pour une meilleure gestion des demandes et des dates disponibles. \nLa date de prestation est réservée et garantie au premier client qui valide le devis et règle l’acompte."
 ],
 [
  "h",
  "2) Garanties"
 ],
 [
  "p",
  "Le délai et le type de garantie de BELANIM.FR sont précisées dans l’offre de BELANIM.FR."
 ],
 [
  "h",
  "3) Conditions et modalités de paiement"
 ],
 [
  "p",
  "A défaut de mention dans les conditions particulières, les paiements seront effectués selon les modalités suivantes :"
 ],
 [
  "p",
  "30% à la commande (signature devis). Si aucun acompte n'a été versé par le client au jour précédent la prestation, BELANIM.FR se réserve le droit d'annuler sans préavis le présent contrat.\nEn outre, la commande est garantie (date reservée, venue du DJ assurée) lorsque le présent devis est signé ET l'acompte est versé."
 ],
 [
  "p",
  "70% le jour de la prestation, une fois l'installation en place, SoundCheck effectué,  AVANT le début de prestation."
 ],
 [
  "p",
  "Le Client paiera BELANIM.FR par tout moyen de paiement à sa convenance entre chèque, espèces, virement ou carte bancaire (acompte réglable en ligne) de manière à ce que le paiement intervienne dans les 30 jours de la réception de la facture finale ou de la demande d’acompte."
 ],
 [
  "p",
  "Ref virement IBAN : FR76 1910 6000 1643 6860 1271 012 / M. BELLANGER Christophe / Crédit Agricole"
 ],
 [
  "p",
  "Tout paiement en retard porte de plein droit d'intérêt en faveur de BELANIM.FR, au taux d’intérêt appliqué par la Banque Centrale Européenne à son opération de refinancement la plus récente majoré de 7 points. En outre, tout retard dans le règlement d’une facture rend immédiatement exigibles toutes les créances même non échues quelque soit le mode de règlement prévu"
 ],
 [
  "p",
  "En outre, BELANIM.FR pourra suspendre l'exécution de la prestation jusqu'au paiement des sommes dues ou résilier le Contrat aux torts exclusifs du Client, comme il est dit à l'article 8."
 ],
 [
  "p",
  "Le cas échéant, BELANIM.FR pourra, sans autre formalité, opérer automatiquement une compensation entre les créances, \nmême non liquides et exigibles, qu’il pourrait avoir sur le Client et les sommes qu’il pourrait lui devoir, et ce à quelque titre que ce soit."
 ],
 [
  "h",
  "4) Clause de sauvegarde"
 ],
 [
  "p",
  "Dans le cas où l’exécution du contrat serait changée par l’entrée en vigueur de dispositions législatives, réglementaires, fiscales, sociales ou par des modifications de l’environnement économique, le Client et BELANIM.FR se réuniraient pour revoir les prix du Contrat en fonction de ces changements. Les nouveaux prix tiendront compte de ces nouvelles conditions sans que le Client ni BELANIM.FR ne tirent profit de ces changements. A défaut d'accord sur ces nouveaux prix, BELANIM.FR se réserve le droit de résilier de plein droit le Contrat sans q'aucune autre démarche, y compris judiciaire, ne soit nécessaire."
 ],
 [
  "h",
  "5) Responsabilité"
 ],
 [
  "p",
  "La responsabilité de BELANIM.FR est strictement limitée aux obligations définies par le Contrat. En aucun cas BELANIM.FR ne sera responsable des dommages indirects ou immatériels éventuellement subis par le Client, tels que, à seul titre d’exemple, les dommages causés par un tiers."
 ],
 [
  "p",
  "La responsabilité de BELANIM.FR est limitée toutes causes confondues, au prix contractuel du matériel ou de la prestation qui donne lieu à réclamation."
 ],
 [
  "p",
  "Le Client et ses assureurs renoncent à tout recours contre BELANIM.FR et ses assureurs au-delà des limites et exclusions mentionnées au présent article."
 ],
 [
  "h",
  "6) Cession"
 ],
 [
  "p",
  "Le Client n’a pas le droit de céder le Contrat à des tiers, même pour partie, sans l’accord écrit et préalable de BELANIM.FR. En cas d’apport, de fusion, ou en cas de changement de contrôle, le Client devra en informer immédiatement BELANIM.FR Dans les trente jours calendaires suivant l'envoi de cette information,BELANIM.FR peut résilier,a sa seule convenance et sans avoir a en justifier, le Contrat sans indemnité moyennant un préavis  de 1 semaine.A défaut d'information par le Client,BELANIM.FR pourra a tout moment a partir de la survenance de l'opération procéder a la résiliation du Contrat,sans indemnité et sans préavis."
 ],
 [
  "p",
  "Dans tous les cas de transfert du bénéfice du Contrat à des tiers, tous les droits de BELANIM.FR qui résultent de celui-ci leur deviennent opposables, y compris le droit d’exiger des dommages et intérêts. Sauf disposition contraire dans le Contrat, le Client reste responsable solidairement, vis a vis de BELANIM.FR,de la complète exécution des obligations du Contrat, et notamment du paiement du prix du Contrat"
 ],
 [
  "h",
  "7) Modification, report, annulation de commande"
 ],
 [
  "p",
  "Aucune modification, aucun report, aucune annulation de commande ne peut être acceptée, sauf accord préalable de BELANIM.FR. Toute annulation non acceptée par BELANIM.FR entraînera de plein droit le cout de 30% TTC du présent contrat."
 ],
 [
  "h",
  "8) Résiliation"
 ],
 [
  "p",
  "Le Contrat pourra être résilié de plein droit par BELANIM.FR dans les cas suivants :"
 ],
 [
  "p",
  "§  à défaut de paiement à l’échéance convenue à l'article 3."
 ],
 [
  "p",
  "§  en cas de non-respect par le Client de ses obligations contractuelles après relance infructueuse."
 ],
 [
  "h",
  "9) Loi applicable"
 ],
 [
  "p",
  "La loi applicable aux prestations faisant l’objet de ces conditions générales est la loi française."
 ],
 [
  "h",
  "10) Règlement des litiges"
 ],
 [
  "p",
  "A défaut d’accord amiable, il est de convention expresse que tout litige relatif au Contrat sera de la compétence exclusive du tribunal \ndans le ressort duquel est situé le siége de BELANIM.FR, même en cas d’appel en garantie ou de pluralité de défendeur"
 ],
 [
  "h",
  "11) Déroulé de prestation"
 ],
 [
  "p",
  "En choisissant BELANIM, vous choisissez un prestataire qui oeuvrera dans le sens de la qualité de la prestation, avec pour priorité le remplissage de l'espace de danse et la satisfaction affichée du public. \nEn aucun cas, une exigence stricte de playlist ou titres ne sera tolérée en cours de prestation et le DJ garde la libertée d'execution qui ira dans le sens de la majorité.\nCe présent contrat concerne une prestation technique, matérielle et musicale, et non une garantie de satisfaction à 100% de l'auditoire."
 ],
 [
  "h",
  "12) Responsabilité liée aux nuisances sonores"
 ],
 [
  "p",
  "Le prestataire (DJ) s’engage à adapter le niveau sonore de la prestation dans la mesure du raisonnable et dans le respect de la législation en vigueur."
 ],
 [
  "p",
  "Le client reconnaît être pleinement responsable du lieu de la prestation, y compris vis-à-vis de ses voisins, et s’engage à prendre toutes les mesures nécessaires pour éviter les troubles de voisinage liés au bruit (prévenir les voisins, respecter les horaires, etc.)."
 ],
 [
  "p",
  "En cas d'intervention des forces de l'ordre pour tapage ou nuisances sonores, le client assume l’entière responsabilité juridique et financière, y compris toute amende ou poursuite éventuelle, sauf en cas de faute manifeste du DJ (volume excessif malgré demande claire de réduction, refus d’arrêter la musique sur ordre des forces de l’ordre, etc.)."
 ],
 [
  "p",
  "Le prestataire se réserve le droit de réduire le volume sonore ou de suspendre temporairement la diffusion musicale en cas d’alerte de nuisance ou d’intervention des autorités, sans que cela ne puisse donner lieu à réclamation ou remboursement."
 ]
];
