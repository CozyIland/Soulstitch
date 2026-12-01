// Zeichnung der Nahkampf-Gegner im gemeinsamen Stil: Umriss LW, Licht von oben links, Nähte.
// Die Pose ergibt sich aus Zustand und Fortschritt (g.t / g.dur) – jeder Angriff hat eine eigene,
// gut lesbare Ausholbewegung. Drei Gestalten: Gladiator, der Alte (Vater) und der Magier.
import { ctx } from '../core/canvas.ts';
import { GY, OUT, LW } from '../core/constants.ts';
import { TAU, clamp } from '../core/util.ts';
import { G } from '../core/state.ts';
import { circ, poly, rr, txt, shade } from './draw.ts';
import type { Glad } from '../game/gladiator.ts';
import { attackDef } from '../game/gladiator.ts';

const S = 2; // Spieleinheiten pro Körpereinheit

interface Pose { sword: number; lean: number; crouch: number; shield: 'side' | 'front' | 'up'; legs: number; run: boolean; thrust: number }

const ease = (k: number) => 1 - (1 - k) * (1 - k);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

function pose(g: Glad): Pose {
  const k = g.dur > 0 ? clamp(g.t / g.dur, 0, 1) : 0;
  const idle = Math.sin(G.time * 2.4) * 0.06;
  const p: Pose = { sword: 0.55 + idle, lean: 0, crouch: 0, shield: 'side', legs: 0, run: false, thrust: 0 };
  switch (g.state) {
    case 'walk': p.legs = Math.sin(g.walk) ; break;
    case 'rec': p.sword = 1.1; p.lean = -0.08; p.crouch = 0.2 + Math.sin(G.time * 6) * 0.05; break;
    case 'stagger': p.sword = 1.35; p.lean = -0.32 + Math.sin(G.time * 18) * 0.05; break;
    case 'guard': p.shield = 'up'; p.sword = 1.0; p.crouch = 0.25; break;
    case 'tele':
      if (g.atk === 'hieb') { p.sword = lerp(0.55, -2.35, ease(k)); p.lean = -0.12 * k; }
      else if (g.atk === 'feger') { p.sword = lerp(0.55, 2.7, ease(k)); p.crouch = 0.85 * k; p.lean = 0.1 * k; }
      else if (g.atk === 'stoss') { p.sword = lerp(0.55, 0.05, ease(k)); p.thrust = -6 * ease(k); p.lean = -0.1 * k; }
      else if (g.atk === 'blink') { p.sword = lerp(0.55, -1.9, ease(k)); p.crouch = 0.3 * k; }
      else { p.lean = -0.18 * k; p.crouch = 0.45 * k; p.shield = 'front'; p.sword = 1.2; }
      break;
    case 'act':
      if (g.atk === 'hieb') { p.sword = lerp(-2.35, 1.15, Math.sqrt(k)); p.lean = 0.16; }
      else if (g.atk === 'feger') { p.sword = lerp(2.7, -0.15, Math.sqrt(k)); p.crouch = 0.85; p.lean = 0.12; }
      else if (g.atk === 'stoss') { p.sword = 0.05; p.thrust = lerp(-6, 9, Math.sqrt(k)); p.lean = 0.14; }
      else if (g.atk === 'blink') { p.sword = lerp(-1.9, 1.45, Math.sqrt(k)); p.crouch = 0.7; p.lean = 0.1; }
      else { p.lean = 0.35; p.shield = 'front'; p.sword = 1.25; p.run = true; p.legs = Math.sin(G.time * 26); }
      break;
  }
  return p;
}

export function drawGladiator(g: Glad): void {
  const P = pose(g), look = g.def.look ?? 'gladiator';
  telegraph(g);
  // Schattenschritt: der Magier verblasst an der alten Stelle
  const fade = g.state === 'tele' && g.atk === 'blink' ? 1 - 0.85 * clamp(g.t / g.dur, 0, 1) : 1;
  ctx.globalAlpha = fade;
  // Schatten (wird kleiner, wenn er in der Luft ist)
  const sk = 1 - Math.min(0.6, g.air / 160);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(g.x, GY + 4, 22 * sk, 5 * sk, 0, 0, TAU); ctx.fill();
  ctx.save(); ctx.translate(0, -g.air);
  if (look === 'vater') drawVater(g, P);
  else if (look === 'magier') drawMagier(g, P);
  else if (look === 'faust') drawFaust(g);
  else drawWarrior(g, P);
  ctx.restore();
  ctx.globalAlpha = 1;
  trail(g);
}

/** Ankündigung: Leuchten, Warnzeichen über dem Kopf, Laufweg/Bodenstreifen */
function telegraph(g: Glad): void {
  if (g.state !== 'tele') return;
  const a = attackDef(g)!, k = clamp(g.t / g.dur, 0, 1);
  const col = a.blockable ? '#ffd040' : '#ff3828';
  // beim Schattenschritt und beim Satz gilt die Warnung dem Zielpunkt
  const x = a.blink || a.leap ? g.tx : g.x;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.25 + 0.35 * k;
  circ(ctx, x, GY - 34, 34 + 6 * Math.sin(G.time * 20), a.blockable ? 'rgba(255,200,60,.35)' : 'rgba(255,60,40,.4)');
  ctx.restore(); ctx.globalAlpha = 1;
  if (a.leap) {
    // Landeplatz: Kreis am Boden und Streifen zu beiden Seiten
    ctx.strokeStyle = (G.time * 12 | 0) % 2 ? '#ff5040' : '#c03020'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x, GY + 2, 12 + 12 * k, 4.5, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = (G.time * 12 | 0) % 2 ? 'rgba(255,60,40,.45)' : 'rgba(255,160,60,.35)';
    ctx.fillRect(x - a.range, GY - 3, a.range * 2, 4);
  }
  if (a.tall) {
    // Aufwärtshaken: Pfeile nach oben vor ihm – auch in der Luft nicht sicher
    for (let t = 0; t < 4; t++) {
      const ax = g.x + g.f * 28, ay = GY - 20 - t * 26;
      ctx.globalAlpha = ((G.time * 10 | 0) + 4 - t) % 4 ? 0.3 : 1;
      poly(ctx, [ax - 7, ay + 4, ax, ay - 6, ax + 7, ay + 4, ax, ay], '#ff5040', null);
    }
    ctx.globalAlpha = 1;
  }
  if (a.blink) {
    // dunkler Riss im Boden, wo er auftaucht, und Rauch an der alten Stelle
    ctx.fillStyle = 'rgba(20,8,24,' + (0.4 + 0.4 * k) + ')'; ctx.beginPath(); ctx.ellipse(x, GY + 2, 14 + 10 * k, 4, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = (G.time * 12 | 0) % 2 ? '#ff5040' : '#c03020'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(x, GY + 2, 18 + 14 * k, 5.5, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = (G.time * 12 | 0) % 2 ? 'rgba(255,60,40,.45)' : 'rgba(255,160,60,.35)';
    ctx.fillRect(x - a.range, GY - 3, a.range * 2, 4);
    for (let i = 0; i < 4; i++) {
      const ph = (G.time * 1.6 + i / 4) % 1;
      ctx.globalAlpha = (1 - ph) * 0.5 * k; circ(ctx, g.fromX + Math.sin(i * 2.3 + G.time * 3) * 10, GY - 30 - ph * 40, 5 + ph * 8, '#3a2c44');
    }
    ctx.globalAlpha = 1;
  }
  {
    const by = GY - 92 - Math.sin(G.time * 12) * 2;
    circ(ctx, x, by, 9, '#140e10'); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
    txt(a.blockable ? '!' : '!!', x, by - 7, col, 'center', 13, true);
    if (a.speed) {
      for (let t = 30; t < 170; t += 24) {
        const ax = g.x + g.f * t;
        ctx.globalAlpha = ((G.time * 10 | 0) + (t / 24 | 0)) % 3 ? 0.35 : 1;
        poly(ctx, [ax - g.f * 5, GY - 30, ax + g.f * 5, GY - 23, ax - g.f * 5, GY - 16, ax - g.f, GY - 23], '#ff5040', null);
      }
      ctx.globalAlpha = 1;
    }
    if (g.atk === 'feger') { // Warnstreifen am Boden
      const x0 = g.f > 0 ? g.x : g.x - a.range;
      ctx.fillStyle = (G.time * 12 | 0) % 2 ? 'rgba(255,60,40,.45)' : 'rgba(255,160,60,.35)';
      ctx.fillRect(x0, GY - 3, a.range, 4);
    }
    if (g.atk === 'stoss') { // Stoßlinie in Brusthöhe
      ctx.globalAlpha = 0.25 + 0.5 * k; ctx.setLineDash([6, 6]); ctx.strokeStyle = '#ffd040'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(g.x + g.f * 20, GY - 40); ctx.lineTo(g.x + g.f * a.range, GY - 40); ctx.stroke();
      ctx.setLineDash([]); ctx.globalAlpha = 1;
    }
  }
}

/** gemeinsame Zeichenhelfer im Körper-Koordinatensystem (eine Einheit = S Pixel) */
function kit(g: Glad) {
  const L = LW / S, fl = g.flash > 0 && (G.time * 30 | 0) % 2 === 0;
  const C = (c: string) => (fl ? '#fff' : c), D = (c: string) => (fl ? '#fff' : shade(c, 0.7));
  const seg = (x1: number, y1: number, x2: number, y2: number, w: number, col: string) => {
    for (const [lw, c] of [[w + L * 1.3, OUT], [w, col]] as [number, string][]) {
      ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
  };
  const stitch = (cx: number, cy: number, r: number) => {
    if (fl) return;
    ctx.strokeStyle = OUT; ctx.lineWidth = L * 0.55; ctx.beginPath();
    ctx.moveTo(cx - r, cy - r); ctx.lineTo(cx + r, cy + r); ctx.moveTo(cx + r, cy - r); ctx.lineTo(cx - r, cy + r); ctx.stroke();
  };
  /** Licht von oben links über die zuletzt gefüllte Form */
  const light = (x0: number, y0: number, x1: number, y1: number, a = 0.28) => {
    if (fl) return;
    const gr = ctx.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, 'rgba(255,255,255,' + a + ')'); gr.addColorStop(1, 'rgba(0,0,0,.42)');
    ctx.fillStyle = gr; ctx.fill();
  };
  const begin = () => { ctx.save(); ctx.translate(g.x, GY); ctx.scale(S * g.f, S); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; };
  return { L, fl, C, D, seg, stitch, light, begin };
}

function drawWarrior(g: Glad, P: Pose): void {
  const d = g.def, { L, fl, C, D, seg, stitch, begin } = kit(g);
  const legLen = 13, hip = -legLen + P.crouch * 4, th = 15, sh = hip - th + 3, hy = hip - th - 5.5;
  begin();
  /** Schwertklinge mit Parierstange an der Hand (x,y), Richtung (c,s) */
  const blade = (x: number, y: number, c: number, s: number, len: number, col: string, guard: string) => {
    seg(x - s * 2.5, y + c * 2.5, x + s * 2.5, y - c * 2.5, 1.6, guard);
    poly(ctx, [x - s * 1.3, y + c * 1.3, x + c * len, y + s * len, x + s * 1.3, y - c * 1.3], col, OUT, L);
  };
  const shield = (x: number, y: number, r: number) => {
    circ(ctx, x, y, r, C(d.metal));
    if (!fl) { const gr = ctx.createLinearGradient(x - r, y - r, x + r, y + r); gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(0,0,0,.4)'); circ(ctx, x, y, r, gr); }
    ctx.strokeStyle = OUT; ctx.lineWidth = L; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    circ(ctx, x, y, r * 0.32, C(d.accent)); ctx.strokeStyle = OUT; ctx.lineWidth = L * 0.7; ctx.stroke();
  };

  ctx.rotate(P.lean);
  // hinteres Bein und hinterer Arm (Schildarm)
  const sw = P.legs * 5;
  const footB = P.run ? -4 - sw : -3 + sw, footF = P.run ? 4 + sw : 3 - sw;
  seg(-2.5, hip, footB - P.crouch * 3, -1, 4.2, D(d.body));
  const hasShield = d.shield !== false, weapon = d.weapon ?? 'schwert';
  if (!hasShield) {
    // ohne Schild: hinterer Arm hängt – oder führt bei der Doppelklinge eine zweite Klinge
    const ba = weapon === 'doppel' ? P.sword + 0.9 : 1.75, bc = Math.cos(ba), bs = Math.sin(ba);
    const bx = -3.5 + bc * 9, by = sh + bs * 9;
    seg(-3.5, sh, bx, by, 3.4, D(d.body));
    if (weapon === 'doppel') blade(bx, by, bc, bs, 16, D('#dcd8cc'), D(d.accent));
  } else if (P.shield === 'side') { seg(-4, sh, -6, sh + 9, 3.6, D(d.body)); shield(-6.5, sh + 9, 7); }
  else seg(-4, sh, 4, sh + 6, 3.6, D(d.body));
  seg(2.5, hip, footF + P.crouch * 2, -1, 4.2, C(d.body));
  // Füße/Sandalen
  for (const fx of [footF + P.crouch * 2]) { rr(ctx, fx - 2, -2.5, 6, 3, 1.2); ctx.fillStyle = C('#5a3e2c'); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = L * 0.8; ctx.stroke(); }

  // Rumpf mit Lederschurz und Nähten
  rr(ctx, -6.5, hip - th, 13, th + 1.5, 3.5); ctx.fillStyle = C(d.body); ctx.fill();
  if (!fl) { const gr = ctx.createLinearGradient(-6, hip - th, 6, hip); gr.addColorStop(0, 'rgba(255,255,255,.28)'); gr.addColorStop(1, 'rgba(0,0,0,.42)'); ctx.fillStyle = gr; ctx.fill(); }
  ctx.strokeStyle = OUT; ctx.lineWidth = L; ctx.stroke();
  poly(ctx, [-7, hip - 3, 7, hip - 3, 6, hip + 4, -6, hip + 4], C('#6a4a34'), OUT, L);
  if (!fl) {
    ctx.strokeStyle = OUT; ctx.lineWidth = L * 0.5; ctx.beginPath();
    for (const x of [-4, -1, 2, 5]) { ctx.moveTo(x, hip - 2); ctx.lineTo(x, hip + 3.5); }
    ctx.moveTo(-4, hip - th + 3); ctx.lineTo(3, hip - th + 9); ctx.stroke();
    stitch(-3, hip - th + 4, 0.9); stitch(0.5, hip - th + 6.5, 0.9);
  }
  // Schulterpanzer
  poly(ctx, [-6, sh - 3, 4, sh - 4, 7, sh + 1, -5, sh + 2], C(d.metal), OUT, L);

  // Kopf mit Helm
  circ(ctx, 1, hy, 6, C(d.body)); ctx.strokeStyle = OUT; ctx.lineWidth = L; ctx.beginPath(); ctx.arc(1, hy, 6, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.arc(1, hy, 6.6, Math.PI * 1.05, Math.PI * 2.05); ctx.lineTo(7.6, hy + 2); ctx.lineTo(-5.6, hy + 2); ctx.closePath();
  ctx.fillStyle = C(d.metal); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = L; ctx.stroke();
  poly(ctx, [-3, hy - 6, 5, hy - 7, 3, hy - 11, -5, hy - 10], C(d.accent), OUT, L);
  if (!fl) {
    ctx.fillStyle = '#140e10'; ctx.fillRect(2, hy - 1, 5.5, 1.6);
    const glow = g.state === 'tele' ? '#ff4a30' : '#ffb060';
    ctx.shadowColor = glow; ctx.shadowBlur = 6; circ(ctx, 5, hy - 0.2, 0.9, glow); ctx.shadowBlur = 0;
    ctx.strokeStyle = OUT; ctx.lineWidth = L * 0.5; ctx.beginPath(); ctx.moveTo(1, hy + 3); ctx.lineTo(6, hy + 3.5); ctx.stroke();
  }

  // Schild vorn bzw. erhoben
  if (hasShield && P.shield === 'front') shield(7, hip - 8, 8);
  if (hasShield && P.shield === 'up') shield(8.5, sh + 2, 9.5);

  // Waffenarm und Waffe; ohne Schild wird mit der Waffe gedeckt (senkrecht vor dem Körper)
  const ang = !hasShield && g.state === 'guard' ? -1.35 : P.sword;
  const ax = 2.5, ay = sh, c = Math.cos(ang), s = Math.sin(ang);
  const hx = ax + c * 10 + P.thrust, hy2 = ay + s * 10;
  seg(ax, ay, hx, hy2, 3.8, C(d.body));
  stitch(ax + c * 3.5, ay + s * 3.5, 0.8);
  if (weapon === 'speer') {
    // langer Schaft, Spitze in der Akzentfarbe
    seg(hx - c * 10, hy2 - s * 10, hx + c * 26, hy2 + s * 26, 1.5, C('#8a6a40'));
    poly(ctx, [hx + c * 25 - s * 2, hy2 + s * 25 + c * 2, hx + c * 33, hy2 + s * 33, hx + c * 25 + s * 2, hy2 + s * 25 - c * 2], C('#dcd8cc'), OUT, L);
    seg(hx + c * 24 - s * 1.8, hy2 + s * 24 + c * 1.8, hx + c * 24 + s * 1.8, hy2 + s * 24 - c * 1.8, 1, C(d.accent));
  } else if (weapon === 'keule') {
    // dicke Keule mit Eisennägeln
    seg(hx, hy2, hx + c * 12, hy2 + s * 12, 2.6, C('#7a5a3a'));
    circ(ctx, hx + c * 15, hy2 + s * 15, 4.6, C('#8a6a48')); ctx.strokeStyle = OUT; ctx.lineWidth = L; ctx.beginPath(); ctx.arc(hx + c * 15, hy2 + s * 15, 4.6, 0, TAU); ctx.stroke();
    if (!fl) for (let k = 0; k < 5; k++) { const a = k * TAU / 5; circ(ctx, hx + c * 15 + Math.cos(a) * 4.4, hy2 + s * 15 + Math.sin(a) * 4.4, 0.9, d.metal); }
  } else if (weapon === 'sense') {
    // Schaft mit gebogener Klinge quer am Ende
    seg(hx - c * 6, hy2 - s * 6, hx + c * 20, hy2 + s * 20, 1.5, C('#6a5a3a'));
    const ex = hx + c * 20, ey = hy2 + s * 20;
    ctx.beginPath(); ctx.moveTo(ex, ey);
    ctx.quadraticCurveTo(ex - s * 10 + c * 4, ey + c * 10 + s * 4, ex - s * 14 - c * 4, ey + c * 14 - s * 4);
    ctx.quadraticCurveTo(ex - s * 7, ey + c * 7, ex + c * 1.5, ey + s * 1.5); ctx.closePath();
    ctx.fillStyle = C('#d0ccc0'); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = L; ctx.stroke();
  } else blade(hx, hy2, c, s, 20, C('#dcd8cc'), C(d.accent));
  ctx.restore();
}

/** Der Alte: gebückt, Bauch, Bart, verbeulte Krone, zerschlissener Umhang, krummes Zepter */
function drawVater(g: Glad, P: Pose): void {
  const d = g.def, { L, fl, C, D, seg, stitch, light, begin } = kit(g);
  const wob = Math.sin(G.time * 3.1) * 0.6; // wackelt immer ein bisschen
  const legLen = 10, hip = -legLen + P.crouch * 3, sh = hip - 13, hy = sh - 6 + wob * 0.3;
  begin();
  ctx.rotate(P.lean - 0.12); // gebückt
  // Umhang hinten
  poly(ctx, [-4, sh - 1, 3, sh - 2, -2, -1, -6, 0, -9, -2, -11 - Math.sin(G.time * 2) * 1.2, 0, -9, sh + 6], D(d.accent), OUT, L);
  if (!fl) { ctx.strokeStyle = OUT; ctx.lineWidth = L * 0.5; ctx.beginPath(); ctx.moveTo(-7, sh + 9); ctx.lineTo(-6, sh + 13); ctx.moveTo(-9, -6); ctx.lineTo(-7.5, -2); ctx.stroke(); }
  // dünne Beine
  const sw = P.legs * 4;
  const footB = P.run ? -3 - sw : -2.5 + sw, footF = P.run ? 3 + sw : 2.5 - sw;
  seg(-2, hip, footB, -1, 2.6, D(d.body));
  seg(2, hip, footF, -1, 2.6, C(d.body));
  for (const fx of [footB, footF]) { rr(ctx, fx - 1.5, -2.6, 5.5, 2.8, 1.3); ctx.fillStyle = C('#6a3a5a'); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = L * 0.8; ctx.stroke(); }
  // hinterer Arm hängt
  seg(-3, sh + 2, -5, sh + 10, 2.6, D(d.body));
  // Bauch und Brust: Nachthemd in Altweiß mit Flicken
  const belly = () => { ctx.beginPath(); ctx.ellipse(1.5, hip - 6, 7.5, 8 + wob * 0.2, 0, 0, TAU); };
  belly(); ctx.fillStyle = C('#d8ccb0'); ctx.fill();
  light(-5, hip - 14, 7, hip);
  belly(); ctx.strokeStyle = OUT; ctx.lineWidth = L; ctx.stroke();
  rr(ctx, 2, hip - 8, 4, 3.5, 0.8); ctx.fillStyle = C(d.accent); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = L * 0.6; ctx.stroke();
  stitch(-2, hip - 4, 0.9); stitch(4.5, hip - 1.5, 0.8);
  // Gürtel (Strick)
  seg(-5, hip - 1.5, 8, hip - 2.5, 1, C('#8a6a40'));
  // Kopf: rund, große Nase, langer Bart
  circ(ctx, 2, hy, 5.2, C(d.body)); ctx.strokeStyle = OUT; ctx.lineWidth = L; ctx.beginPath(); ctx.arc(2, hy, 5.2, 0, TAU); ctx.stroke();
  poly(ctx, [-1.5, hy + 1.5, 7, hy + 1, 6.5, hy + 6, 3, hy + 11 + wob * 0.4, 0, hy + 6], C('#ece6d8'), OUT, L);
  if (!fl) { ctx.strokeStyle = 'rgba(23,16,19,.5)'; ctx.lineWidth = L * 0.4; ctx.beginPath(); ctx.moveTo(2, hy + 3); ctx.lineTo(3, hy + 9); ctx.moveTo(4.5, hy + 3); ctx.lineTo(4, hy + 7); ctx.stroke(); }
  circ(ctx, 7.4, hy - 0.2, 1.9, C('#d89a86')); ctx.strokeStyle = OUT; ctx.lineWidth = L * 0.8; ctx.beginPath(); ctx.arc(7.4, hy - 0.2, 1.9, 0, TAU); ctx.stroke();
  if (!fl) {
    // müde Augen, die bei der Ankündigung empört aufgehen
    const open = g.state === 'tele' || g.state === 'act' ? 1.5 : g.state === 'stagger' ? 0.2 : 0.7;
    ctx.fillStyle = '#140e10'; ctx.beginPath(); ctx.ellipse(4.6, hy - 1.6, 0.9, open, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ece6d8'; ctx.lineWidth = L * 0.9; ctx.beginPath(); ctx.moveTo(3, hy - 3.6); ctx.lineTo(6.2, hy - 3.2 + (g.state === 'tele' ? 0.8 : 0)); ctx.stroke();
  }
  // verbeulte, schiefe Krone
  ctx.save(); ctx.translate(1, hy - 4.6); ctx.rotate(-0.28 + wob * 0.05);
  poly(ctx, [-4.5, 0, 4.5, 0, 5, -4.5, 2.5, -2, 0.5, -5, -1.5, -2.2, -4.5, -4], C(d.metal), OUT, L);
  if (!fl) { circ(ctx, 0.5, -1.2, 0.9, d.accent); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-4, -1, 3, 0.8); }
  ctx.restore();
  // Zepter-Arm
  const ax = 3, ay = sh + 1, c = Math.cos(P.sword), s = Math.sin(P.sword);
  const hx = ax + c * 8, hy2 = ay + s * 8;
  seg(ax, ay, hx, hy2, 2.8, C(d.body));
  stitch(ax + c * 3, ay + s * 3, 0.7);
  const tx = hx + c * 15 - s * 1.5, ty = hy2 + s * 15 + c * 1.5; // leicht krumm
  seg(hx - c * 3, hy2 - s * 3, tx, ty, 1.6, C('#8a6a40'));
  circ(ctx, tx, ty, 2.6, C(d.metal)); ctx.strokeStyle = OUT; ctx.lineWidth = L; ctx.beginPath(); ctx.arc(tx, ty, 2.6, 0, TAU); ctx.stroke();
  if (!fl) circ(ctx, tx - 0.8, ty - 0.8, 0.8, 'rgba(255,255,255,.6)');
  ctx.restore();
}

/** Der Magier: lange Kutte mit Kapuze, Maske mit leuchtenden Augen, langer Kampfstab */
function drawMagier(g: Glad, P: Pose): void {
  const d = g.def, { L, fl, C, D, seg, stitch, light, begin } = kit(g);
  const hip = -12 + P.crouch * 4, sh = hip - 16, hy = sh - 5;
  const sway = P.legs * 2.5 + Math.sin(G.time * 1.8) * 0.6;
  begin();
  ctx.rotate(P.lean);
  // hinterer Arm
  seg(-3, sh + 2, -5, sh + 11, 3, D(d.body));
  // Kutte bis zum Boden, schwingt beim Gehen
  const robe = [-5, sh, 5.5, sh, 7, hip, 10 + sway, -0.5, -9 + sway, -0.5, -6.5, hip];
  poly(ctx, robe, C(d.body), null);
  light(-6, sh, 8, 0);
  poly(ctx, robe, null, OUT, L);
  // Saum und Gürtel in dunkler Borte, goldene Schnalle
  seg(-9 + sway, -1.2, 10 + sway, -1.2, 1.4, C(d.metal));
  seg(-6.5, hip, 7, hip, 1.8, C(d.metal));
  rr(ctx, 0, hip - 1.4, 2.8, 2.8, 0.6); ctx.fillStyle = C(d.accent); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = L * 0.6; ctx.stroke();
  if (!fl) { ctx.strokeStyle = OUT; ctx.lineWidth = L * 0.5; ctx.beginPath(); ctx.moveTo(1, sh + 2); ctx.lineTo(1.5, hip - 2); ctx.stroke(); }
  stitch(-2.5, sh + 5, 0.9); stitch(-1.5, hip + 5, 0.9); stitch(4, hip + 6, 0.8);
  // Kapuze und Maske
  poly(ctx, [-6, sh + 1, -6.5, hy - 2, -3, hy - 7.5, 3.5, hy - 7, 7.5, hy - 2.5, 7, sh + 1], C(d.metal), OUT, L);
  const mask = () => { ctx.beginPath(); ctx.ellipse(3.2, hy - 0.6, 3.6, 4.6, 0, 0, TAU); };
  mask(); ctx.fillStyle = C('#d8ccb0'); ctx.fill(); light(0, hy - 5, 6, hy + 4, 0.2);
  mask(); ctx.strokeStyle = OUT; ctx.lineWidth = L; ctx.stroke();
  if (!fl) {
    ctx.strokeStyle = OUT; ctx.lineWidth = L * 0.45; ctx.beginPath(); ctx.moveTo(3.2, hy - 5); ctx.lineTo(3.2, hy + 3.8); ctx.stroke();
    const glow = g.state === 'tele' ? '#ff6a40' : d.accent;
    ctx.shadowColor = glow; ctx.shadowBlur = 8;
    for (const ex of [2, 5]) { ctx.fillStyle = glow; ctx.beginPath(); ctx.ellipse(ex, hy - 1.2, 0.7, 1.3, 0, 0, TAU); ctx.fill(); }
    ctx.shadowBlur = 0;
  }
  // Stabarm: der Stab liegt mittig in der Hand, beim Stoß fährt die Hand nach vorn
  const ax = 3, ay = sh + 1, c = Math.cos(P.sword), s = Math.sin(P.sword);
  const hx = ax + c * 8 + P.thrust, hy2 = ay + s * 8;
  seg(ax, ay, hx, hy2, 3.2, C(d.body));
  stitch(ax + c * 3, ay + s * 3, 0.7);
  const bx = hx - c * 11, by = hy2 - s * 11, tx = hx + c * 18, ty = hy2 + s * 18;
  seg(bx, by, tx, ty, 1.8, C('#4a3a30'));
  // Stabkopf: dunkler Kristall in Goldfassung (die Magie schläft noch)
  ctx.save(); ctx.translate(tx, ty); ctx.rotate(P.sword);
  poly(ctx, [0, -2.2, 4.5, 0, 0, 2.2, -1.2, 0], C('#3a5a7a'), OUT, L);
  seg(-1.4, -2.4, -1.4, 2.4, 1, C(d.accent));
  if (!fl) circ(ctx, 1.4, -0.6, 0.6, 'rgba(200,240,255,.7)');
  ctx.restore();
  ctx.restore();
}

/** Der Faustkämpfer: nackter Oberkörper, Stirnband, bandagierte Fäuste, Boxerhaltung */
function drawFaust(g: Glad): void {
  const d = g.def, { L, fl, C, D, seg, stitch, light, begin } = kit(g);
  const k = g.dur > 0 ? clamp(g.t / g.dur, 0, 1) : 0, e = ease(k), sq = Math.sqrt(k);
  const bob = Math.sin(G.time * (g.phase >= 0 || g.revived ? 9 : 4)) * 0.6;
  let lean = 0, crouch = 0, legs = 0, run = false;
  // Fäuste relativ zur Schulter: vordere (F) und hintere (B)
  let F: [number, number] = [8, 1 + bob], B: [number, number] = [5, 3 + bob];
  const atk = g.atk;
  switch (g.state) {
    case 'walk': legs = Math.sin(g.walk); break;
    case 'guard': F = [7, -6]; B = [6, -4]; crouch = 0.25; break;
    case 'evade': lean = -0.4; F = [4, -4]; B = [2, -2]; break;
    case 'rec': F = [7, 9]; B = [3, 9]; crouch = 0.15 + Math.sin(G.time * 7) * 0.05; break;
    case 'stagger': lean = -0.3 + Math.sin(G.time * 18) * 0.06; F = [5, 8 + Math.sin(G.time * 20) * 2]; B = [-2, 7]; break;
    case 'roar': F = [9, -13 + Math.sin(G.time * 16)]; B = [-6, -12]; lean = -0.15; crouch = 0.1; break;
    case 'tele':
      if (atk === 'jab') { F = [lerp(8, 4, e), 1]; lean = -0.05 * k; }
      else if (atk === 'haken') { F = [lerp(8, -7, e), lerp(1, -3, e)]; lean = -0.22 * e; crouch = 0.2 * k; }
      else if (atk === 'uppercut') { F = [lerp(8, 5, e), lerp(1, 12, e)]; crouch = 0.9 * e; lean = 0.08 * k; }
      else if (atk === 'vorstoss') { lean = -0.2 * e; crouch = 0.4 * e; F = [lerp(8, 5, e), 0]; }
      else if (atk === 'satz') { crouch = e; F = [6, lerp(1, 6, e)]; B = [3, lerp(3, 7, e)]; }
      break;
    case 'act':
      if (atk === 'jab') { F = [lerp(4, 18, sq), 0]; lean = 0.12; }
      else if (atk === 'haken') { F = [lerp(-7, 17, sq), -3 - Math.sin(Math.PI * sq) * 6]; lean = 0.28; }
      else if (atk === 'uppercut') { F = [lerp(5, 11, sq), lerp(12, -16, sq)]; crouch = 0.9 * (1 - sq); lean = -0.1 * sq; }
      else if (atk === 'vorstoss') { F = [18, 0]; lean = 0.35; run = true; legs = Math.sin(G.time * 30); }
      else if (atk === 'satz') { const land = k > 0.8; F = land ? [10, 10] : [5, -13]; B = land ? [4, 10] : [0, -12]; crouch = land ? 0.7 : 0.3; }
      break;
  }
  const legLen = 13, hip = -legLen + crouch * 5, th = 14, sh = hip - th + 3, hy = hip - th - 5.5;
  begin();
  ctx.rotate(lean);
  // Beine in Schrittstellung
  const sw = legs * 5;
  const footB = run ? -5 - sw : -5 + sw, footF = run ? 5 + sw : 5 - sw;
  seg(-2.5, hip, footB - crouch * 3, -1, 4.4, D(d.body));
  seg(2.5, hip, footF + crouch * 2, -1, 4.4, C(d.body));
  for (const [fx, col] of [[footB - crouch * 3, D('#3a2c2a')], [footF + crouch * 2, C('#3a2c2a')]] as [number, string][]) {
    rr(ctx, fx - 2, -2.6, 6, 3, 1.2); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = L * 0.8; ctx.stroke();
  }
  // Arm mit Ellbogen (Schulter → Faust), Faust bandagiert
  const arm = (sx: number, sy: number, hx: number, hy2: number, col: string, wrap: string) => {
    const dx = hx - sx, dy = hy2 - sy, dist = Math.min(Math.hypot(dx, dy), 13.5) || 1, l = 7;
    const mx = sx + dx / 2, my = sy + dy / 2, h = Math.sqrt(Math.max(0, l * l - (dist / 2) * (dist / 2)));
    const ex = mx - (dy / dist) * h * -1, ey = my + (dx / dist) * h; // Ellbogen nach unten/hinten
    seg(sx, sy, ex, ey, 4, col); seg(ex, ey, hx, hy2, 3.6, col);
    circ(ctx, hx, hy2, 3.3, wrap); ctx.strokeStyle = OUT; ctx.lineWidth = L; ctx.beginPath(); ctx.arc(hx, hy2, 3.3, 0, TAU); ctx.stroke();
    if (!fl) { ctx.strokeStyle = 'rgba(23,16,19,.45)'; ctx.lineWidth = L * 0.45; ctx.beginPath(); ctx.moveTo(hx - 2.6, hy2 - 1); ctx.lineTo(hx + 2.6, hy2 - 1.6); ctx.moveTo(hx - 2.4, hy2 + 1.2); ctx.lineTo(hx + 2.4, hy2 + 0.6); ctx.stroke(); }
  };
  // hinterer Arm
  arm(-2, sh + 1, B[0] - 1, sh + B[1], D(d.body), D(d.metal));
  // Oberkörper: breit, Muskeln, Nähte
  const torso = () => { ctx.beginPath(); ctx.moveTo(-7, sh - 1); ctx.lineTo(7.5, sh - 1.5); ctx.lineTo(5, hip); ctx.lineTo(-5, hip); ctx.closePath(); };
  torso(); ctx.fillStyle = C(d.body); ctx.fill(); light(-6, sh, 6, hip);
  torso(); ctx.strokeStyle = OUT; ctx.lineWidth = L; ctx.stroke();
  if (!fl) {
    ctx.strokeStyle = 'rgba(23,16,19,.5)'; ctx.lineWidth = L * 0.5; ctx.beginPath();
    ctx.moveTo(0, sh + 1); ctx.lineTo(0.5, sh + 5); ctx.moveTo(-3, sh + 5); ctx.quadraticCurveTo(0.5, sh + 6.5, 4, sh + 5);
    ctx.moveTo(-2, hip - 4); ctx.lineTo(3, hip - 4); ctx.stroke();
    stitch(-4, sh + 2, 0.9); stitch(3.5, hip - 2, 0.8);
  }
  // Hose mit Gürtel
  poly(ctx, [-5.5, hip - 1.5, 5.5, hip - 1.5, 6.5, hip + 5, 1, hip + 5, 0, hip + 2.5, -1, hip + 5, -6.5, hip + 5], C('#3a3448'), OUT, L);
  seg(-5.5, hip - 1.2, 5.5, hip - 1.2, 1.3, C(d.accent));
  // Kopf: kahl, Stirnband mit wehenden Enden, Narbe
  circ(ctx, 1.5, hy, 5.6, C(d.body)); ctx.strokeStyle = OUT; ctx.lineWidth = L; ctx.beginPath(); ctx.arc(1.5, hy, 5.6, 0, TAU); ctx.stroke();
  const wave = Math.sin(G.time * 8) * 1.2;
  poly(ctx, [-4, hy - 2, -9, hy - 3 + wave, -8.5, hy - 0.5 + wave], C(d.accent), OUT, L * 0.8);
  poly(ctx, [-4, hy - 1.5, -8, hy + 1.5 - wave, -7, hy + 3 - wave], C(d.accent), OUT, L * 0.8);
  seg(-4, hy - 2.6, 7, hy - 3, 1.8, C(d.accent));
  if (!fl) {
    const glow = g.revived ? '#ffd040' : g.state === 'tele' ? '#ff4a30' : '#2a1c1e';
    if (g.revived || g.state === 'tele') { ctx.shadowColor = glow; ctx.shadowBlur = 7; }
    ctx.fillStyle = glow; ctx.beginPath(); ctx.ellipse(4.6, hy - 0.4, 0.9, 1.1, 0, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(23,16,19,.6)'; ctx.lineWidth = L * 0.5; ctx.beginPath();
    ctx.moveTo(3, hy + 2.8); ctx.lineTo(6.5, hy + 2.6); ctx.moveTo(-0.5, hy - 1); ctx.lineTo(1.5, hy + 2); ctx.stroke();
  }
  // vorderer Arm (Schlagarm)
  arm(3, sh + 1, F[0] + 3, sh + F[1], C(d.body), C(d.metal));
  ctx.restore();
  // ab der zweiten Phase dampft er, mit dem zusätzlichen Leben glüht er golden
  if ((g.phase >= 0 || g.revived) && !fl && (G.time * 20 | 0) % 3 === 0) {
    G.fx.push({ x: g.x + (Math.random() - 0.5) * 18, y: GY - 40 - g.air - Math.random() * 20, vx: 0, vy: -30, life: 0.5, col: g.revived ? '#ffd040' : 'rgba(255,255,255,.5)', r: g.revived ? 2 : 3 });
  }
}

/** Spur des laufenden Angriffs: Hiebbogen, Fegelinie, Stoß oder Bodenwelle */
function trail(g: Glad): void {
  // Hiebspur während des Schlags
  if (g.state === 'act' && !attackDef(g)!.speed && !(attackDef(g)!.leap && g.t < g.dur * 0.8)) {
    const a = attackDef(g)!, k = clamp(g.t / g.dur, 0, 1);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - k * 0.6;
    ctx.strokeStyle = a.blockable ? 'rgba(255,230,170,.85)' : 'rgba(255,120,80,.9)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath();
    if (a.both) { for (const sd of [-1, 1]) { const x0 = g.x + sd * 8; ctx.moveTo(x0, GY - 5); ctx.lineTo(x0 + sd * (a.range - 8) * k, GY - 5); } }
    else if (a.tall) { const x0 = g.x + g.f * 26; ctx.moveTo(x0, GY - 20); ctx.lineTo(x0 + g.f * 6, GY - 20 - 110 * k); }
    else if (g.atk === 'jab') { ctx.moveTo(g.x + g.f * 20, GY - 44); ctx.lineTo(g.x + g.f * a.range, GY - 44); }
    else if (g.atk === 'stoss') { ctx.moveTo(g.x + g.f * 24, GY - 40); ctx.lineTo(g.x + g.f * a.range * (0.5 + 0.5 * k), GY - 40); }
    else if (a.low) { const x0 = g.x + g.f * 6; ctx.moveTo(x0, GY - 6); ctx.lineTo(x0 + g.f * a.range * k, GY - 6); }
    else { const cy = GY - 40, r = 40; const a0 = g.f > 0 ? -2.2 : Math.PI + 2.2, a1 = g.f > 0 ? lerp(-2.2, 0.9, k) : Math.PI - lerp(-2.2, 0.9, k); ctx.arc(g.x, cy, r, Math.min(a0, a1), Math.max(a0, a1)); }
    ctx.stroke(); ctx.restore(); ctx.globalAlpha = 1;
  }
  // Taumeln: kreisende Sterne
  if (g.state === 'stagger') {
    for (let i = 0; i < 3; i++) {
      const a = G.time * 6 + i * TAU / 3;
      circ(ctx, g.x + Math.cos(a) * 12, GY - 78 + Math.sin(a) * 4, 2.2, '#ffe080');
    }
  }
}
