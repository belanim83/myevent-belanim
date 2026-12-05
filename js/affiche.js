// My Event by BELANIM.FR — affiche « Flashez-moi » avec le QR code de la soirée
// Deux formats : écran 16:9 (TV, vidéoprojecteur, écran DJ) et A4 portrait (impression, chevalet).

const ROUGE = '#df0f23', NOIR = '#000000', DOUX = '#b8aea6';

async function fontsReady() {
  try {
    await Promise.all(['700 100px Oswald', '600 100px Oswald', '500 100px Oswald', '600 40px Inter', '500 40px Inter'].map(f => document.fonts.load(f)));
  } catch (e) { /* polices système en secours */ }
}
async function qrImage(text, size) {
  const QR = (await import('https://esm.sh/qrcode@1.5.4')).default;
  const url = await QR.toDataURL(text, { margin: 0, width: size, errorCorrectionLevel: 'H', color: { dark: '#000000', light: '#ffffff' } });
  return loadImg(url);
}
const loadImg = (src) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src; });

function rrect(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
// Texte qui rétrécit jusqu'à tenir dans la largeur
function fit(c, text, font, size, maxW) {
  let s = size;
  do { c.font = font.replace('{s}', s); s -= 2; } while (c.measureText(text).width > maxW && s > 10);
  return s + 2;
}
function spaced(c, text, x, y, spacing, align = 'left') {
  const chars = [...text];
  const w = chars.reduce((t, ch) => t + c.measureText(ch).width + spacing, -spacing);
  let cx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  c.textAlign = 'left';
  for (const ch of chars) { c.fillText(ch, cx, y); cx += c.measureText(ch).width + spacing; }
  return w;
}
// Logo BELANIM.FR : 5 barres d'égaliseur + nom (point rouge)
function logo(c, x, y, h, align = 'left') {
  const bars = [0.47, 0.76, 1, 0.65, 0.88], bw = h * 0.16, gap = h * 0.1;
  const barsW = bars.length * bw + (bars.length - 1) * gap;
  c.font = `700 ${h * 0.92}px Oswald, Impact, sans-serif`;
  const wB = c.measureText('BELANIM').width, wDot = c.measureText('.').width, wFR = c.measureText('FR').width;
  const total = barsW + h * 0.28 + wB + wDot + wFR;
  let cx = align === 'center' ? x - total / 2 : x;
  c.fillStyle = ROUGE;
  bars.forEach((b, i) => { rrect(c, cx + i * (bw + gap), y + h * (1 - b), bw, h * b, bw / 2); c.fill(); });
  cx += barsW + h * 0.28;
  c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  const base = y + h * 0.97;
  c.fillStyle = '#fff'; c.fillText('BELANIM', cx, base); cx += wB;
  c.fillStyle = ROUGE; c.fillText('.', cx, base); cx += wDot;
  c.fillStyle = '#fff'; c.fillText('FR', cx, base);
  return total;
}
// Fond : noir, halo rouge, faisceaux de lumière et égaliseur
function background(c, W, H, seed = 7) {
  c.fillStyle = NOIR; c.fillRect(0, 0, W, H);
  let g = c.createRadialGradient(W * 0.18, H * 1.05, 0, W * 0.18, H * 1.05, W * 0.75);
  g.addColorStop(0, 'rgba(223,15,35,0.55)'); g.addColorStop(0.45, 'rgba(223,15,35,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  g = c.createRadialGradient(W * 0.85, -H * 0.1, 0, W * 0.85, -H * 0.1, W * 0.6);
  g.addColorStop(0, 'rgba(255,255,255,0.10)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // faisceaux
  c.save(); c.globalCompositeOperation = 'lighter';
  [[0.08, 0.35], [0.3, 0.5], [0.62, 0.62], [0.9, 0.78]].forEach(([fx, ang], i) => {
    const x0 = W * fx, beam = c.createLinearGradient(x0, 0, x0, H * 0.9);
    beam.addColorStop(0, i % 2 ? 'rgba(223,15,35,0.20)' : 'rgba(255,255,255,0.09)'); beam.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = beam; c.beginPath(); c.moveTo(x0 - 6, 0); c.lineTo(x0 + 6, 0);
    c.lineTo(x0 + Math.cos(ang) * H * 0.55 + W * 0.06, H); c.lineTo(x0 + Math.cos(ang) * H * 0.55 - W * 0.06, H); c.closePath(); c.fill();
  });
  c.restore();
  // égaliseur en bas
  let r = seed; const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  const bw = W / 120;
  for (let i = 0; i < 120; i++) {
    const h = H * (0.03 + rnd() * 0.11) * (0.6 + 0.4 * Math.sin(i / 9));
    c.fillStyle = `rgba(223,15,35,${0.18 + rnd() * 0.25})`;
    rrect(c, i * bw + bw * 0.18, H - h, bw * 0.64, h, bw * 0.3); c.fill();
  }
  // vignette
  g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.65)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
}
// Carte blanche du QR code (bord rouge lumineux)
function qrCard(c, img, x, y, s, r) {
  c.save(); c.shadowColor = 'rgba(223,15,35,0.75)'; c.shadowBlur = s * 0.08;
  c.fillStyle = '#fff'; rrect(c, x, y, s, s, r); c.fill(); c.restore();
  c.lineWidth = s * 0.012; c.strokeStyle = ROUGE; rrect(c, x, y, s, s, r); c.stroke();
  const pad = s * 0.085;
  c.imageSmoothingEnabled = false;
  c.drawImage(img, x + pad, y + pad, s - 2 * pad, s - 2 * pad);
  c.imageSmoothingEnabled = true;
}
// Bandeau rouge « VOTRE TITRE ! »
function redBanner(c, text, x, y, size, align = 'left', maxW = 2000) {
  c.font = `700 ${size}px Oswald, Impact, sans-serif`;
  const s = fit(c, text, '700 {s}px Oswald, Impact, sans-serif', size, maxW - size * 0.6);
  const w = c.measureText(text).width, padX = s * 0.3, h = s * 1.22;
  const bx = align === 'center' ? x - (w + 2 * padX) / 2 : x;
  c.save(); c.translate(bx, y); c.transform(1, 0, -0.12, 1, 0, 0);
  c.fillStyle = ROUGE; c.fillRect(0, 0, w + 2 * padX, h); c.restore();
  c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'middle';
  c.fillText(text, bx + padX - s * 0.06, y + h * 0.53);
  c.textBaseline = 'alphabetic';
  return h;
}

const shortUrl = (u) => u.replace(/^https?:\/\//, '');

// ev : événement ; url : lien invités ; format : 'ecran' | 'a4' ; sub : ligne d'info (facultatif)
export async function makePoster({ url, title, format = 'ecran', sub = 'Le DJ reçoit votre demande en direct !' }) {
  await fontsReady();
  const W = format === 'a4' ? 2480 : 1920, H = format === 'a4' ? 3508 : 1080;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  background(c, W, H);
  const qr = await qrImage(url, 900);

  if (format === 'ecran') {
    const L = 110, colW = 880;
    logo(c, L, 70, 78);
    c.fillStyle = DOUX; c.font = '600 26px Inter, Arial, sans-serif'; spaced(c, 'DJ · SON · LUMIÈRE · ANIMATION', L + 2, 196, 4);
    c.fillStyle = '#fff';
    const s1 = fit(c, 'FLASHEZ-MOI', '700 {s}px Oswald, Impact, sans-serif', 210, colW);
    c.font = `700 ${s1}px Oswald, Impact, sans-serif`; c.textAlign = 'left'; c.fillText('FLASHEZ-MOI', L - 4, 450);
    c.font = '600 92px Oswald, Impact, sans-serif'; c.fillText('ET DEMANDEZ', L, 580);
    redBanner(c, 'VOTRE TITRE !', L + 6, 612, 104, 'left', colW);
    // ligne d'info
    c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 2; rrect(c, L, 818, colW, 86, 14); c.stroke();
    c.fillStyle = ROUGE; [0.5, 0.8, 1, 0.7].forEach((b, i) => { rrect(c, L + 30 + i * 13, 861 - 26 * b + 13, 8, 26 * b, 4); c.fill(); });
    c.fillStyle = '#fff'; c.font = '600 italic 34px Inter, Arial, sans-serif';
    const s2 = fit(c, sub, '600 italic {s}px Inter, Arial, sans-serif', 34, colW - 120);
    c.font = `600 italic ${s2}px Inter, Arial, sans-serif`; c.fillText(sub, L + 100, 873);
    // QR
    const S = 700, qx = W - S - 120, qy = 120;
    qrCard(c, qr, qx, qy, S, 56);
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '500 30px Inter, Arial, sans-serif';
    c.fillText('ou rendez-vous sur', qx + S / 2, qy + S + 62);
    c.font = '700 36px Inter, Arial, sans-serif';
    const s3 = fit(c, shortUrl(url), '700 {s}px Inter, Arial, sans-serif', 36, S + 100); c.font = `700 ${s3}px Inter, Arial, sans-serif`;
    c.fillText(shortUrl(url), qx + S / 2, qy + S + 108);
    if (title) { c.fillStyle = DOUX; c.font = '500 26px Oswald, sans-serif'; spaced(c, title.toUpperCase(), qx + S / 2, qy + S + 158, 3, 'center'); }
  } else {
    const cx = W / 2;
    logo(c, cx, 170, 170, 'center');
    c.fillStyle = DOUX; c.font = '600 56px Inter, Arial, sans-serif'; spaced(c, 'DJ · SON · LUMIÈRE · ANIMATION', cx, 470, 9, 'center');
    c.fillStyle = '#fff'; c.textAlign = 'center';
    const s1 = fit(c, 'FLASHEZ-MOI', '700 {s}px Oswald, Impact, sans-serif', 380, W - 260);
    c.font = `700 ${s1}px Oswald, Impact, sans-serif`; c.fillText('FLASHEZ-MOI', cx, 880);
    c.font = '600 170px Oswald, Impact, sans-serif'; c.fillText('ET DEMANDEZ', cx, 1100);
    redBanner(c, 'VOTRE TITRE !', cx, 1160, 190, 'center', W - 300);
    const S = 1500, qx = cx - S / 2, qy = 1520;
    qrCard(c, qr, qx, qy, S, 110);
    c.fillStyle = '#fff'; c.textAlign = 'center';
    const s2 = fit(c, sub, '600 italic {s}px Inter, Arial, sans-serif', 66, W - 300);
    c.font = `600 italic ${s2}px Inter, Arial, sans-serif`; c.fillText(sub, cx, qy + S + 140);
    c.font = '500 52px Inter, Arial, sans-serif'; c.fillStyle = DOUX; c.fillText('ou rendez-vous sur', cx, qy + S + 250);
    c.fillStyle = '#fff'; const s3 = fit(c, shortUrl(url), '700 {s}px Inter, Arial, sans-serif', 66, W - 300); c.font = `700 ${s3}px Inter, Arial, sans-serif`;
    c.fillText(shortUrl(url), cx, qy + S + 335);
    if (title) { c.fillStyle = DOUX; c.font = '500 54px Oswald, sans-serif'; spaced(c, title.toUpperCase(), cx, qy + S + 440, 6, 'center'); }
  }
  return cv;
}
