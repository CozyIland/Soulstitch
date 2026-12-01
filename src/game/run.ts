// Ein Run: vom Verlassen des Abgrunds bis zum Tod oder Sieg.
// Abgrund → Run → Kampf (Vater, Gladiatoren, Magier) → Run-Ende mit Auswertung → Abgrund
import { RUN_FIGHTS, RUN_REWARD, BOSSES } from '../data/index.ts';
import type { FightRef } from '../data/index.ts';
import { go } from './scenes.ts';
import { prof, persist } from './profile.ts';
import { bossReward } from './stats.ts';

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

/** Alle Kämpfe, die im Testmodus als Start gewählt werden können: Run-Kämpfe, dann die alten Schuss-Bosse. */
export const TEST_FIGHTS: FightRef[] = [
  ...RUN_FIGHTS,
  ...BOSSES.map((_, i) => ({ kind: 'boss' as const, n: i + 1 })),
];

/** Kampfliste ab einem gewählten Start: Run-Kämpfe laufen den normalen Run ab, alte Bosse die alte Boss-Reihe. */
export function fightsFrom(start: FightRef): FightRef[] {
  if (start.kind === 'boss') return BOSSES.map((_, i) => ({ kind: 'boss' as const, n: i + 1 })).slice(start.n - 1);
  const i = RUN_FIGHTS.findIndex((f) => f.kind === 'gladiator' && f.id === start.id);
  return RUN_FIGHTS.slice(Math.max(0, i));
}

/** Belohnung eines Kampfes in Shards (Tabelle in run.json) */
export function fightReward(f: FightRef): number {
  return f.kind === 'gladiator' ? RUN_REWARD[f.id] ?? 0 : bossReward(f.n, true);
}

export function startRun(fights: FightRef[] = RUN_FIGHTS): void {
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
