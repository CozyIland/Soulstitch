// Ein Run: vom Verlassen des Abgrunds bis zum Tod oder Sieg.
// Abgrund → Run → Kampf (Vater, Gladiatoren, Magier) → Run-Ende mit Auswertung → Abgrund
import { BOSSES } from '../data/index.ts';
import type { FightRef } from '../data/index.ts';
import { go } from './scenes.ts';
import { prof, persist } from './profile.ts';
import { bossReward } from './stats.ts';
import { buildRun, waveReward } from './waves.ts';

export interface Run {
  fights: FightRef[]; // Reihenfolge der Kämpfe
  i: number;          // aktueller Kampf (0-basiert)
  shards: number;     // in diesem Run eingesammelte Shards
  got: number[];      // eingesammelte Shards pro Kampf
  won: number;        // gewonnene Kämpfe
  result: null | 'death' | 'victory';
  killer: string;     // wer den Körper zerstört hat
}

export const R = {
  run: null as Run | null,
  last: null as Run | null, // zuletzt beendeter Run, für die Auswertung
};

/** Alle Kämpfe, die im Testmodus als Start gewählt werden können: die Wellen eines Laufs, dann die alten Schuss-Bosse. */
export const TEST_FIGHTS: FightRef[] = [
  ...buildRun(),
  ...BOSSES.map((_, i) => ({ kind: 'boss' as const, n: i + 1 })),
];

/**
 * Kampfliste ab einem gewählten Start: ab einer Welle (oder dem ersten Auftritt eines Gegners) läuft ein
 * frisch gewürfelter Lauf weiter; alte Bosse laufen die alte Boss-Reihe ab.
 */
export function fightsFrom(start: FightRef): FightRef[] {
  if (start.kind === 'boss') return BOSSES.map((_, i) => ({ kind: 'boss' as const, n: i + 1 })).slice(start.n - 1);
  const run = buildRun();
  const i = start.wave ? start.wave - 1 : run.findIndex((f) => f.kind === 'gladiator' && f.id === start.id);
  // Standardgegner, der in diesem Lauf nicht gewürfelt wurde: mit seinen eigenen Lebenspunkten vorneweg
  if (i < 0) return [{ kind: 'gladiator', id: start.id }, ...run.slice(1)];
  run[i] = { kind: 'gladiator', id: start.id, wave: i + 1 };
  return run.slice(i);
}

/** Belohnung eines Kampfes in Shards (Plan in run.json) */
export function fightReward(f: FightRef): number {
  return f.kind === 'gladiator' ? waveReward(f) : bossReward(f.n, true);
}

export function startRun(fights: FightRef[] = buildRun()): void {
  R.run = { fights, i: 0, shards: 0, got: fights.map(() => 0), won: 0, result: null, killer: '' };
  prof.save.runs++;
  persist();
  go('fight', fights[0]);
}

export const currentFight = (): FightRef | null => (R.run ? R.run.fights[R.run.i] : null);

/** Ein Essenz-Tropfen wurde eingesammelt: sofort gutschreiben und speichern. */
export function collect(shards: number): void {
  prof.save.shards += shards;
  if (R.run) { R.run.shards += shards; R.run.got[R.run.i] += shards; }
  persist();
}

/** Der Kampf ist gewonnen. */
export function fightWon(): void {
  if (!R.run) return;
  R.run.won++;
  prof.save.best = Math.max(prof.save.best, R.run.won);
  persist();
}

/** Nach dem Sieg-Banner: nächster Kampf oder Ende des Runs. */
export function nextFight(): void {
  if (!R.run) return;
  if (R.run.i >= R.run.fights.length - 1) return endRun('victory');
  R.run.i++;
  go('fight', R.run.fights[R.run.i]);
}

/** Run-Ende: Auswertung, danach (beim Tod) der Abstieg in den Abgrund. */
export function endRun(result: 'death' | 'victory', killer = ''): void {
  if (R.run) { R.run.result = result; R.run.killer = killer; R.last = R.run; }
  R.run = null;
  go('summary');
}

/** Run abbrechen, ohne Ergebnis (Pause-Menü, Debug). */
export function abortRun(): void {
  R.run = null;
}
