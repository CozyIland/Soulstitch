// Der Gladiator: Nahkampf-Gegner mit drei klar angekündigten Angriffen.
//   Hieb        – von oben, blockbar.                  Antwort: blocken, ausweichen, zurückweichen
//   Fegeschlag  – flach am Boden, NICHT blockbar.      Antwort: springen, ausweichen, zurückweichen
//   Sturmangriff – rennt quer durch die Arena.         Antwort: drüberspringen, durchdashen, blocken
//   Stabstoß     – weit nach vorn, blockbar (Magier).
//   Schattenschritt – verschwindet, taucht am markierten Punkt hinter der Spielfigur auf und schlägt
//                  flach zu beiden Seiten (Magier). Antwort: weglaufen, springen, ausweichen
//   Jab / Haken  – schnelle bzw. langsame, starke Faustschläge (Faustkämpfer), blockbar.
//   Aufwärtshaken – trifft auch in der Luft, nicht blockbar.  Antwort: ausweichen, zurückweichen
//   Vorstoß      – kurzer, schneller Ansturm.             Antwort: blocken, drüberspringen, durchdashen
//   Satz         – Sprung auf deine Stelle, Landung trifft flach zu beiden Seiten.  Antwort: weglaufen, springen
// Derselbe Ablauf steuert alle Nahkampf-Gegner; sie unterscheiden sich nur in den Daten
// (Angriffe, Muster, Phasen nach Lebenspunkten, zusätzliches Leben, Ausweichen).
// Nach jedem Angriff folgt eine Erholung: das Fenster zum Zurückschlagen.
// Reine Logik ohne Browser; gezeichnet wird in render/gladiator.ts.
import { GY, AL, AR } from '../core/constants.ts';
import { rnd, clamp } from '../core/util.ts';
import type { Rect } from '../core/util.ts';
import { GLAD_ATTACKS } from '../data/index.ts';
import type { GladiatorDef, GladAttackId, GladAttack } from '../data/index.ts';

export type GladState = 'walk' | 'wait' | 'tele' | 'act' | 'rec' | 'stagger' | 'guard' | 'evade' | 'roar' | 'dead';

export interface Glad {
  def: GladiatorDef;  // aktuelle Werte (Grundwerte + Phase)
  base: GladiatorDef; // Grundwerte aus den Daten
  phase: number;      // -1 = Grundwerte, sonst Index in base.phases
  revived: boolean;   // zusätzliches Leben schon verbraucht
  air: number;        // Höhe über dem Boden (Satz)
  queue: GladAttackId[]; // Rest des laufenden Angriffsmusters
  x: number; f: number; vx: number;
  hp: number; max: number;
  state: GladState;
  t: number;        // Zeit im aktuellen Zustand
  dur: number;      // Dauer des aktuellen Zustands
  atk: GladAttackId | null; // laufender oder nächster Angriff
  next: GladAttackId;
  hitDone: boolean; // dieser Angriff hat schon getroffen (oder wurde abgewehrt)
  chained: boolean; // zweiter Angriff einer Kette
  recent: number;   // Treffer kurz hintereinander (Taumeln ab 3)
  recentT: number;
  flash: number;    // Aufblitzen nach Treffer
  walk: number;     // Laufphase für die Animation
  tx: number;       // Ziel des Schattenschritts
  fromX: number;    // Startpunkt des Schattenschritts (für die Darstellung)
}

/** Ereignisse, die das Kampfmodul in Ton und Effekte übersetzt */
export type GladEvent = 'tele' | 'swing' | 'charge' | 'wall' | 'guard' | 'clang' | 'stagger' | 'trip' | 'blink'
  | 'land' | 'evade' | 'phase' | 'revive';

/** Ankündigung bei Ketten und Gegenhieb, relativ zur normalen (kürzer, aber noch reagierbar) */
export const QUICK_TELE = 0.85;
export const GLAD_HALF_W = 14;
export const GLAD_H = 62;

export function createGlad(def: GladiatorDef, x = 470): Glad {
  const g: Glad = {
    def, base: def, phase: -1, revived: false, air: 0, queue: [],
    x, f: -1, vx: 0, hp: def.hp, max: def.hp,
    state: 'wait', t: 0, dur: 0.8, atk: null, next: 'hieb',
    hitDone: false, chained: false, recent: 0, recentT: 0, flash: 0, walk: 0, tx: x, fromX: x,
  };
  updatePhase(g);
  pickNext(g);
  return g;
}

/** Phase passend zu den Lebenspunkten setzen. Gibt true zurück, wenn sie gewechselt hat. */
function updatePhase(g: Glad): boolean {
  if (g.revived || !g.base.phases) return false;
  let ph = -1;
  g.base.phases.forEach((p, i) => { if (g.hp <= g.max * p.at + 1e-9) ph = i; });
  if (ph === g.phase) return false;
  g.phase = ph;
  g.def = ph < 0 ? g.base : { ...g.base, ...g.base.phases[ph] };
  return true;
}

/** Schaden eines Treffers: fester Wert des Gegners/der Phase oder der des Angriffs */
export const hitDmg = (g: Glad): number => g.def.dmg ?? attackDef(g)?.dmg ?? 1;

/** Wütend (ab einem Teil der Lebenspunkte): kürzere Pausen und Ankündigungen */
export const enraged = (g: Glad): boolean => !!g.def.enrage && g.hp > 0 && g.hp <= g.max * g.def.enrage.at;
const teleScale = (g: Glad): number => g.def.teleScale * (enraged(g) ? g.def.enrage!.teleScale : 1);
const pauseScale = (g: Glad): number => (enraged(g) ? g.def.enrage!.pause : 1);
/** Angriffe, die man an einen anderen hängen oder als Gegenhieb nutzen kann (ohne Bewegung) */
const strikes = (def: GladiatorDef): GladAttackId[] => {
  const l = def.attacks.filter((id) => !GLAD_ATTACKS[id].speed && !GLAD_ATTACKS[id].blink && !GLAD_ATTACKS[id].leap);
  return l.length ? l : ['hieb'];
};

const pick = (def: GladiatorDef): GladAttackId => def.attacks[Math.floor(Math.random() * def.attacks.length)];
/** nächsten Angriff wählen: ein ganzes Muster (falls vorhanden) oder einen einzelnen Angriff */
function pickNext(g: Glad): void {
  const pats = g.def.patterns;
  if (pats && pats.length) {
    const p = pats[Math.floor(Math.random() * pats.length)];
    g.next = p[0]; g.queue = p.slice(1);
  } else { g.next = pick(g.def); g.queue = []; }
}
export const attackDef = (g: Glad): GladAttack | null => (g.atk ? GLAD_ATTACKS[g.atk] : null);

/** Gewünschter Abstand zum Spieler, um den nächsten Angriff zu starten */
function wantDist(id: GladAttackId): [number, number] {
  const a = GLAD_ATTACKS[id];
  if (a.dist) return a.dist;
  if (a.blink) return [0, 999];
  return a.speed ? [110, 999] : [0, a.range - 8];
}

function setState(g: Glad, s: GladState, dur: number): void {
  g.state = s; g.t = 0; g.dur = dur;
}

function startAttack(g: Glad, id: GladAttackId, px: number, quick = false): void {
  g.atk = id;
  g.f = px >= g.x ? 1 : -1;
  g.hitDone = false;
  if (GLAD_ATTACKS[id].blink) {
    // hinter der Spielfigur auftauchen (an der Wand: so nah wie möglich)
    const side = Math.sign(px - g.x) || 1;
    g.fromX = g.x;
    g.tx = clamp(px + side * 44, AL + GLAD_HALF_W + 6, AR - GLAD_HALF_W - 6);
  }
  // Satz: landet genau dort, wo die Spielfigur bei der Ankündigung steht
  if (GLAD_ATTACKS[id].leap) { g.fromX = g.x; g.tx = clamp(px, AL + GLAD_HALF_W, AR - GLAD_HALF_W); }
  setState(g, 'tele', GLAD_ATTACKS[id].tele * teleScale(g) * (quick ? QUICK_TELE : 1));
}

/** Debug/Tests: sofort einen bestimmten Angriff ankündigen */
export function forceAttack(g: Glad, id: GladAttackId, px: number): void {
  g.chained = true; // keine Kette anhängen
  g.queue = [];
  startAttack(g, id, px);
}

/** Ein Schritt KI. px = x-Position der Spielfigur. Gibt Ereignisse für Ton/Effekte zurück. */
export function updateGlad(g: Glad, dt: number, px: number): GladEvent[] {
  const ev: GladEvent[] = [];
  g.t += dt;
  g.flash = Math.max(0, g.flash - dt);
  g.recentT -= dt;
  if (g.recentT <= 0) g.recent = 0;
  // Rückstoß
  g.x += g.vx * dt;
  g.vx *= Math.pow(0.002, dt);
  const d = px - g.x, ad = Math.abs(d);

  switch (g.state) {
    case 'wait':
      g.f = d >= 0 ? 1 : -1;
      if (g.t >= g.dur) setState(g, 'walk', 4);
      break;
    case 'walk': {
      g.f = d >= 0 ? 1 : -1;
      const [lo, hi] = wantDist(g.next);
      let dir = 0;
      if (ad > hi) dir = g.f;
      else if (ad < lo) dir = -g.f;
      // an der Wand gefangen oder zu lange gelaufen: einfach angreifen
      const stuck = dir === -g.f && (g.x < AL + 30 || g.x > AR - 30);
      if (dir === 0 || stuck || g.t > g.dur) { startAttack(g, g.next, px); ev.push('tele'); break; }
      g.x += dir * g.def.speed * (dir === g.f ? 1 : 0.8) * dt;
      g.walk += dt * g.def.speed * 0.09;
      break;
    }
    case 'tele':
      if (g.t >= g.dur) {
        const a = attackDef(g)!;
        setState(g, 'act', a.act);
        if (a.blink) { g.x = g.tx; g.f = px >= g.x ? 1 : -1; ev.push('blink'); }
        ev.push(a.speed ? 'charge' : 'swing');
      }
      break;
    case 'act': {
      const a = attackDef(g)!;
      if (a.leap) {
        const k = clamp(g.t / g.dur, 0, 1);
        g.x = g.fromX + (g.tx - g.fromX) * k;
        g.air = Math.sin(Math.PI * k) * 95;
        g.f = px >= g.x ? 1 : -1;
        if (g.t >= g.dur) { g.air = 0; ev.push('land'); }
      }
      if (a.speed) {
        g.x += g.f * a.speed! * dt;
        if (g.x <= AL + GLAD_HALF_W || g.x >= AR - GLAD_HALF_W) {
          ev.push('wall');
          if (g.def.clumsy) { stagger(g, 1.5); ev.push('trip'); } else endAttack(g);
          break;
        }
      }
      if (g.t >= g.dur) endAttack(g);
      break;
    }
    case 'rec':
    case 'stagger':
    case 'roar':
      g.air = 0;
      if (g.t >= g.dur) { pickNext(g); setState(g, 'wait', rnd(g.def.pause[0], g.def.pause[1]) * pauseScale(g)); }
      break;
    case 'evade':
      // nach dem Ausweichen sofort ein schneller Konter
      if (g.t >= g.dur) { startAttack(g, strikes(g.def)[0], px, true); ev.push('tele'); }
      break;
    case 'guard':
      g.f = d >= 0 ? 1 : -1;
      // nach dem Schild kommt sofort ein schneller Gegenhieb
      if (g.t >= g.dur) { startAttack(g, strikes(g.def)[0], px, true); ev.push('tele'); }
      break;
  }
  g.x = clamp(g.x, AL + GLAD_HALF_W, AR - GLAD_HALF_W);
  return ev;

  function endAttack(gg: Glad): void {
    const a = attackDef(gg)!;
    gg.air = 0;
    // Angriffsmuster: der nächste Teil folgt mit kurzer Ankündigung
    if (gg.queue.length) {
      gg.chained = true;
      startAttack(gg, gg.queue.shift()!, px, true);
      ev.push('tele');
      return;
    }
    if (!gg.chained && !a.speed && !a.leap && Math.random() < gg.def.chain + (enraged(gg) ? 0.2 : 0)) {
      gg.chained = true;
      const l = strikes(gg.def);
      startAttack(gg, l[Math.floor(Math.random() * l.length)], px, true);
      ev.push('tele');
    } else {
      gg.chained = false;
      setState(gg, 'rec', a.rec);
    }
  }
}

/** Trefferfläche des laufenden Angriffs, nur während er aktiv ist */
export function gladAttackBox(g: Glad): Rect | null {
  if (g.state !== 'act' || g.hitDone) return null;
  const a = attackDef(g)!;
  if (a.leap && g.t < g.dur * 0.8) return null; // trifft erst bei der Landung
  if (a.speed) return { x: g.x - 16, y: GY - 44, w: 32, h: 44 };
  if (a.both) return { x: g.x - a.range, y: GY - 16, w: a.range * 2, h: 16 };
  const x0 = g.f > 0 ? g.x + 4 : g.x - a.range;
  if (a.tall) return { x: x0, y: GY - 140, w: a.range - 4, h: 132 };
  return a.low ? { x: x0, y: GY - 16, w: a.range - 4, h: 16 } : { x: x0, y: GY - 64, w: a.range - 4, h: 56 };
}

export const gladHurtbox = (g: Glad): Rect => ({ x: g.x - GLAD_HALF_W, y: GY - GLAD_H - g.air, w: GLAD_HALF_W * 2, h: GLAD_H });

/** Der Angriff wurde geblockt oder pariert: Sturmangriff prallt ab, Parade lässt taumeln. */
export function gladDeflected(g: Glad, parry: boolean): void {
  g.hitDone = true;
  if (parry) { stagger(g, 0.9); return; }
  if (attackDef(g)?.speed) { g.vx = -g.f * 120; g.queue = []; setState(g, 'rec', 0.8); }
}

export function stagger(g: Glad, dur: number): void {
  g.atk = null; g.chained = false; g.recent = 0; g.queue = []; g.air = 0;
  setState(g, 'stagger', dur);
}

/** Schaden durch die Spielfigur. Gibt zurück, ob er wirkte, und ein Ereignis (Schild, Taumeln). */
export function hurtGlad(g: Glad, dmg: number, dir: number, knock: number, heavy: boolean): { ok: boolean; ev?: GladEvent } {
  if (g.state === 'dead' || g.state === 'roar') return { ok: false };
  const fromFront = Math.sign(-dir) === g.f;
  if (g.state === 'guard' && fromFront) { g.vx = dir * knock * 0.4; return { ok: false, ev: 'clang' }; }
  // Ausweichen: springt beim Laufen oder Warten manchmal nach hinten weg und kontert dann
  if (g.def.evade && (g.state === 'walk' || g.state === 'wait') && Math.random() < g.def.evade) {
    g.vx = dir * 340; g.atk = null; setState(g, 'evade', 0.3);
    return { ok: false, ev: 'evade' };
  }
  g.hp = Math.max(0, g.hp - dmg);
  g.flash = 0.12;
  g.vx = dir * knock;
  if (g.hp <= 0) {
    // zusätzliches Leben: steht noch einmal auf, schneller und stärker
    const rv = g.base.revive;
    if (rv && !g.revived) {
      g.revived = true; g.max = rv.hp; g.hp = rv.hp; g.queue = []; g.air = 0; g.atk = null;
      g.def = { ...g.base, ...(g.base.phases?.[g.base.phases.length - 1] ?? {}), ...rv };
      setState(g, 'roar', 1.4);
      return { ok: true, ev: 'revive' };
    }
    setState(g, 'dead', 99); return { ok: true };
  }
  if (updatePhase(g)) { g.queue = []; g.atk = null; g.air = 0; setState(g, 'roar', 0.8); return { ok: true, ev: 'phase' }; }
  g.recent++; g.recentT = 1.2;
  // Während der Ankündigung unterbricht nur ein schwerer Treffer; in der Erholung taumelt er leichter.
  if (heavy && g.state !== 'act') { stagger(g, 0.55); return { ok: true, ev: 'stagger' }; }
  if (g.recent >= 3 && (g.state === 'rec' || g.state === 'walk' || g.state === 'wait')) {
    if (Math.random() < g.def.guard) { setState(g, 'guard', 0.8); g.recent = 0; return { ok: true, ev: 'guard' }; }
    stagger(g, 0.45); return { ok: true, ev: 'stagger' };
  }
  return { ok: true };
}
