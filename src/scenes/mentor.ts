// Lehrmeister im Abgrund: Wer einen Lehrmeister (z. B. den Faustkämpfer) einmal besiegt hat,
// kann bei ihm gegen Essenz lernen, mehrere Fähigkeiten des Körpers gleichzeitig zu nutzen.
// Fenster über dem Leichenhaufen; Bedienung per Antippen (erst wählen, dann kaufen) oder W/S + Enter, Esc schließt.
import { ctx } from '../core/canvas.ts';
import { W, H, OUT } from '../core/constants.ts';
import { inR } from '../core/util.ts';
import { G } from '../core/state.ts';
import { beep } from '../core/audio.ts';
import { KP, ok, mouse, touch } from '../core/input.ts';
import { txt, ptxt, rr } from '../render/draw.ts';
import { drawGladiator } from '../render/gladiator.ts';
import { MENTORS, GLADIATOR } from '../data/index.ts';
import type { MentorOffer } from '../data/index.ts';
import { prof, persist } from '../game/profile.ts';
import { moneyTxt } from '../game/currency.ts';
import { createGlad } from '../game/gladiator.ts';
import type { Glad } from '../game/gladiator.ts';

/** Knopf im Kopf des Leichenhaufens */
export const MENTOR_BTN = { x: 318, y: 8, w: 138, h: 24 };
const PANEL = { x: 110, y: 52, w: 420, h: 262 };
const OFFER = (i: number) => ({ x: 236, y: 118 + i * 60, w: 284, h: 54 });
const CLOSE = { x: 430, y: 278, w: 90, h: 28 };

let open = false, sel = 0, buy = -1, msg = '';
let figure: Glad | null = null;

/** Der erste freigeschaltete Lehrmeister (im Testmodus immer da) */
export function mentorId(): string | null {
  for (const id in MENTORS) if (prof.test || prof.save.seen.includes('mentor:' + id)) return id;
  return null;
}
export const mentorOpen = (): boolean => open;

const owned = (o: MentorOffer) => prof.save.limit >= o.limit;
/** nur der Reihe nach: erst Limit 2, dann 3 */
const blocked = (o: MentorOffer) => prof.save.limit < o.limit - 1;

function openMentor(): void {
  const id = mentorId();
  if (!id) return;
  open = true; sel = 0; buy = -1; msg = MENTORS[id].greet;
  figure = createGlad(GLADIATOR[id], 172); figure.f = 1;
  beep(330, .08); setTimeout(() => beep(440, .1), 70);
}

function act(i: number): void {
  const m = MENTORS[mentorId()!], o = m.offers[i];
  sel = i;
  if (owned(o)) { msg = 'Das kannst du schon.'; buy = -1; return; }
  if (blocked(o)) { msg = 'Erst das andere lernen.'; buy = -1; beep(110, .15, 'sawtooth'); return; }
  if (buy !== i) { buy = i; beep(300, .03); return; } // erstes Antippen: nur auswählen
  if (prof.save.shards < o.price) { msg = 'Zu wenig Essenz (' + moneyTxt(prof.save.shards) + ' von ' + moneyTxt(o.price) + ').'; beep(110, .2, 'sawtooth'); return; }
  prof.save.shards -= o.price;
  prof.save.limit = Math.max(prof.save.limit, o.limit);
  persist(); buy = -1;
  msg = 'Gut so! ' + o.n + ' – zeig\'s mir in der Arena.';
  beep(523, .08); setTimeout(() => beep(784, .12), 80); setTimeout(() => beep(1046, .2, 'triangle', .05), 160);
}

/** Eingaben im Abgrund: gibt true zurück, wenn der Lehrmeister sie verbraucht hat. */
export function updMentor(dt: number): boolean {
  if (!open) {
    if (mentorId() && (KP('KeyL') || (mouse.click && inR(MENTOR_BTN, mouse.x, mouse.y)))) { openMentor(); mouse.click = false; return true; }
    return false;
  }
  const m = MENTORS[mentorId()!], n = m.offers.length;
  if (figure) { figure.t += dt; }
  if (KP('Escape', 'KeyL') || (mouse.click && (inR(CLOSE, mouse.x, mouse.y) || !inR(PANEL, mouse.x, mouse.y)))) { open = false; beep(250, .05); mouse.click = false; return true; }
  if (KP('KeyW', 'ArrowUp')) { sel = (sel + n - 1) % n; buy = -1; beep(300, .03); }
  if (KP('KeyS', 'ArrowDown')) { sel = (sel + 1) % n; buy = -1; beep(300, .03); }
  if (ok()) act(sel);
  if (mouse.click) for (let i = 0; i < n; i++) if (inR(OFFER(i), mouse.x, mouse.y)) act(i);
  mouse.click = false;
  return true;
}

export function drawMentorButton(): void {
  const id = mentorId();
  if (!id) return;
  const r = MENTOR_BTN;
  rr(ctx, r.x, r.y, r.w, r.h, 6); ctx.fillStyle = (G.time * 1.5 | 0) % 2 && prof.save.limit < 3 ? 'rgba(150,50,30,.9)' : 'rgba(110,40,26,.9)'; ctx.fill();
  ctx.strokeStyle = '#ffb070'; ctx.lineWidth = 1.3; ctx.stroke();
  txt(MENTORS[id].button + (touch.mode ? '' : ' (L)'), r.x + r.w / 2, r.y + 5, '#ffe8d0', 'center', 11.5, true);
}

export function drawMentor(): void {
  if (!open) return;
  const m = MENTORS[mentorId()!];
  ctx.fillStyle = 'rgba(8,5,7,.7)'; ctx.fillRect(0, 0, W, H);
  const P = PANEL;
  rr(ctx, P.x, P.y, P.w, P.h, 10); ctx.fillStyle = 'rgba(28,18,18,.97)'; ctx.fill(); ctx.strokeStyle = '#ffb070'; ctx.lineWidth = 1.6; ctx.stroke();
  // der Lehrmeister selbst, links im Fenster
  ctx.save(); ctx.beginPath(); ctx.rect(P.x, P.y, 120, P.h); ctx.clip();
  if (figure) drawGladiator(figure);
  ctx.restore();
  txt(m.name, P.x + 126, P.y + 10, '#ffd8a0', 'left', 18, true, true);
  // Begrüßung bzw. Rückmeldung, umgebrochen
  ctx.font = '11px "Trebuchet MS","Segoe UI",Verdana,sans-serif';
  const lines: string[] = [];
  for (const w of msg.split(' ')) { const c = lines.length ? lines[lines.length - 1] + ' ' + w : w; if (lines.length && ctx.measureText(c).width < 280) lines[lines.length - 1] = c; else lines.push(w); }
  lines.slice(0, 2).forEach((l, i) => txt(l, P.x + 126, P.y + 34 + i * 14, '#d0c8b0', 'left', 11));
  m.offers.forEach((o, i) => {
    const r = OFFER(i), has = owned(o), lock = blocked(o), on = i === sel, pick = i === buy;
    rr(ctx, r.x, r.y, r.w, r.h, 7);
    ctx.fillStyle = has ? 'rgba(90,200,255,.14)' : pick ? 'rgba(255,216,120,.18)' : 'rgba(0,0,0,.4)'; ctx.fill();
    ctx.strokeStyle = has ? '#5ff' : pick ? '#ffd878' : on ? 'rgba(255,216,120,.6)' : 'rgba(255,255,255,.15)'; ctx.lineWidth = 1.3; ctx.stroke();
    txt(o.n, r.x + 10, r.y + 6, lock ? '#7a6e66' : '#fff', 'left', 13, true);
    txt(o.d, r.x + 10, r.y + 24, lock ? '#6e625c' : '#d0c8b0', 'left', 9.5);
    const tag = has ? ['GELERNT', '#5ff'] : lock ? ['erst das andere', '#7a6e66'] : [moneyTxt(o.price), prof.save.shards >= o.price ? '#8fe6ff' : '#ff6050'];
    txt(tag[0], r.x + r.w - 10, r.y + 6, tag[1], 'right', 11, true);
    if (pick) ptxt('Nochmal antippen: lernen', r.x + r.w - 10, r.y + 38, '#ffd878', 'right', 9.5, true);
  });
  rr(ctx, CLOSE.x, CLOSE.y, CLOSE.w, CLOSE.h, 6); ctx.fillStyle = 'rgba(16,10,12,.9)'; ctx.fill(); ctx.strokeStyle = 'rgba(240,224,176,.4)'; ctx.lineWidth = 1.2; ctx.stroke();
  txt('‹ Zurück', CLOSE.x + CLOSE.w / 2, CLOSE.y + 7, '#f0e0b0', 'center', 11, true);
  txt('Fähigkeits-Limit: ' + prof.save.limit, P.x + 126, CLOSE.y + 8, '#9a8a80', 'left', 10.5, true);
  ctx.strokeStyle = OUT;
}
