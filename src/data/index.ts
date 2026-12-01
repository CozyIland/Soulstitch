// Spielinhalte als Daten. Diese Datei typisiert die JSON-Dateien und bereitet sie auf;
// neue Teile, Bosse oder Texte werden in den JSON-Dateien ergänzt, nicht hier.
import partsJson from './parts.json' with { type: 'json' };
import bossesJson from './bosses.json' with { type: 'json' };
import balanceJson from './balance.json' with { type: 'json' };
import textsJson from './texts.json' with { type: 'json' };
import gladJson from './gladiators.json' with { type: 'json' };
import runJson from './run.json' with { type: 'json' };
import mentorsJson from './mentors.json' with { type: 'json' };
import type { AttackName, MoveName, ShapeName, AbilityId } from '../game/constants.ts';

export type SlotType = 'kopf' | 'brust' | 'herz' | 'arm' | 'bein';
export type SlotKey = 'kopf' | 'brust' | 'herz' | 'armL' | 'armR' | 'beinL' | 'beinR';
export type Equip = Record<SlotKey, string>;

export interface Part {
  id: string;
  n: string; // Name
  d: string; // Beschreibung
  p: number; // Preis in Shards (10 Shards = 1 Essenz; 0 = Startteil)
  col: string;
  typ: SlotType;
  look?: string;   // Aussehen an der Figur (render/body.ts)
  size: number;    // Größe: mehr Masse = mehr Herzen
  weight: number;  // Gewicht: schwer = langsamer, springt niedriger
  arch?: AbilityId; // Archetyp, für den das Teil Punkte gibt
  pts?: number;
  hp?: number; sp?: number; fr?: number; dmg?: number; bs?: number; life?: number;
  dcd?: number; jmp?: number; inv?: number; leech?: number;
  home?: number; horn?: number; twin?: number; rage?: number;
}
export interface Slot { k: SlotKey; n: string; t: SlotType }

export interface BossDef {
  name: string;
  shape: ShapeName;
  color: string;
  accent: string;
  size: 1 | 2 | 3;
  speed: number;
  move: MoveName;
  cooldown: number;
  attacks: [AttackName, ...number[]][];
}

const types = partsJson.types as unknown as Record<SlotType, Omit<Part, 'typ'>[]>;
export const PARTS = {} as Record<SlotType, Part[]>;
export const PART: Record<string, Part> = {};
for (const t of Object.keys(types) as SlotType[]) {
  PARTS[t] = types[t].map((q) => ({ ...q, typ: t }));
  for (const q of PARTS[t]) PART[q.id] = q;
}
export const SLOTS = partsJson.slots as Slot[];
export const BOSSES = bossesJson as unknown as BossDef[];
export const BALANCE = balanceJson;
export const TEXTS = textsJson;

// ---------- Gladiatoren (Nahkampf-Gegner) ----------
export type GladAttackId = 'hieb' | 'feger' | 'sturm' | 'stoss' | 'blink' | 'jab' | 'haken' | 'uppercut' | 'vorstoss' | 'satz';
export interface GladAttack {
  name: string;
  tele: number;   // Ankündigung in Sekunden (wird mit teleScale des Gladiators multipliziert)
  act: number;    // aktive Zeit, in der der Angriff trifft
  rec: number;    // Erholung danach: hier ist der Gladiator verwundbar
  range: number;  // Reichweite nach vorn
  dmg: number;
  blockable: boolean;
  low: boolean;   // trifft nur am Boden: überspringen
  speed?: number; // nur Sturmangriff
  blink?: boolean; // Schattenschritt: erscheint am markierten Punkt hinter der Spielfigur
  both?: boolean;  // trifft zu beiden Seiten
  leap?: boolean;  // Satz: springt im Bogen auf die Stelle der Spielfigur, trifft erst bei der Landung
  tall?: boolean;  // trifft auch in der Luft (Aufwärtshaken): nicht überspringbar
  dist?: [number, number]; // gewünschter Abstand zum Start (sonst aus der Reichweite)
}

/** Kampfphase: ab at (Anteil der Lebenspunkte) gelten diese Werte statt der Grundwerte */
export interface GladPhase {
  at: number;
  speed?: number; pause?: [number, number]; teleScale?: number; guard?: number; chain?: number;
  evade?: number; dmg?: number; attacks?: GladAttackId[]; patterns?: GladAttackId[][];
}
/** Aussehen: Gladiator (Standard), der Alte (Vater) oder der Magier */
export type GladLook = 'gladiator' | 'vater' | 'magier' | 'faust';
export interface GladiatorDef {
  id: string; name: string; hp: number; speed: number;
  look?: GladLook;
  weapon?: 'schwert' | 'speer' | 'keule' | 'sense' | 'doppel'; // Waffe des Gladiators (Standard: Schwert)
  shield?: boolean;        // false = ohne Schild (Standard: mit)
  std?: boolean;           // Standardgegner für die Wellen zwischen den Hauptkämpfen
  pause: [number, number]; // Wartezeit zwischen Angriffen (min, max)
  teleScale: number;       // < 1 = kürzere Ankündigung
  guard: number;           // Wahrscheinlichkeit, nach Treffern den Schild zu heben
  chain: number;           // Wahrscheinlichkeit, direkt einen zweiten Angriff anzuhängen
  attacks: GladAttackId[];
  clumsy?: boolean;        // stolpert, wenn er beim Sturmangriff gegen die Wand rennt
  /** ab at (Anteil der Lebenspunkte) kürzere Pausen und Ankündigungen */
  enrage?: { at: number; pause: number; teleScale: number };
  dmg?: number;            // Schaden jedes Treffers (sonst der des Angriffs)
  evade?: number;          // Wahrscheinlichkeit, einem Schlag nach hinten auszuweichen (beim Laufen/Warten)
  patterns?: GladAttackId[][]; // Angriffsmuster: feste Folgen statt einzelner Zufallsangriffe
  phases?: GladPhase[];    // Phasen nach Lebenspunkten (absteigend nach at)
  /** zusätzliches Leben: steht nach dem „Tod“ mit hp Lebenspunkten und diesen Werten wieder auf */
  revive?: Omit<GladPhase, 'at'> & { hp: number };
  mentor?: boolean;        // Lehrmeister: nach dem ersten Sieg im Abgrund verfügbar
  body: string; metal: string; accent: string;
}
export const GLAD_ATTACKS = gladJson.attacks as Record<GladAttackId, GladAttack>;
export const GLADIATORS = gladJson.gladiators as unknown as GladiatorDef[];
export const GLADIATOR: Record<string, GladiatorDef> = Object.fromEntries(GLADIATORS.map((g) => [g.id, g]));

// ---------- Kampf-Reihenfolge eines Runs ----------
/**
 * Ein Kampf: ein Gladiator (Nahkampf) oder einer der alten Schuss-Bosse (Magie-Vorschau, nur im Testmodus).
 * wave = Welle im Lauf; der Gegner hat dann so viele Lebenspunkte, wie die Welle zählt.
 */
export type FightRef = { kind: 'gladiator'; id: string; wave?: number } | { kind: 'boss'; n: number };
/** Aufbau eines Laufs: Anzahl Wellen, feste Hauptkämpfe, Standardgegner je Wellenbereich (siehe game/waves.ts) */
export interface RunPlan {
  waves: number;
  standardShards: number;
  main: { wave: number; id: string; shards: number }[];
  pool: { from: number; to: number; ids: string[] }[];
}
export const RUN_PLAN = runJson as unknown as RunPlan;
export const SHARDS_PER_ESSENCE = runJson.shardsPerEssence;

// ---------- Sprüche (Vater, Magier …) ----------
/** first: beim allerersten Treffen, intro: danach reihum (eine Gruppe pro Lauf), hurt/trip/defeat: einzelne Sprüche */
export interface Speech { first: string[]; intro: string[][]; hurt: string[]; trip: string[]; defeat: string[]; phase?: string[]; revive?: string[] }
export const SPEECH = textsJson.speech as Record<string, Speech>;

export function fightName(f: FightRef): string {
  return f.kind === 'gladiator' ? GLADIATOR[f.id].name : BOSSES[f.n - 1].name;
}

/** Ersetzt {platzhalter} in einem Text. */
export function fmt(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

// ---------- Lehrmeister im Abgrund ----------
/** Ein Angebot: erhöht das Fähigkeits-Limit (wie viele Fähigkeiten des Körpers gleichzeitig wirken) */
export interface MentorOffer { id: string; n: string; d: string; price: number; limit: number }
export interface MentorDef { name: string; button: string; greet: string; offers: MentorOffer[] }
/** Schlüssel = ID des Gegners, der nach dem ersten Sieg zum Lehrmeister wird */
export const MENTORS = mentorsJson as Record<string, MentorDef>;
