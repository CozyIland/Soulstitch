// Wellen eines Laufs: Welle n hat einen Gegner mit n Lebenspunkten.
// Hauptkämpfe (Vater, Rekrut, …, Magier) stehen fest; dazwischen kommen Standardgegner,
// pro Lauf zufällig aus dem Pool des Wellenbereichs gezogen (nie zweimal derselbe hintereinander).
// Reine Logik ohne Browser.
import { RUN_PLAN } from '../data/index.ts';
import type { FightRef } from '../data/index.ts';

export type Rand = () => number;

/** Alle Wellen eines Laufs, Welle 1 zuerst. */
export function buildRun(rand: Rand = Math.random): FightRef[] {
  const out: FightRef[] = [];
  let prev = '';
  for (let wave = 1; wave <= RUN_PLAN.waves; wave++) {
    const main = RUN_PLAN.main.find((m) => m.wave === wave);
    let id = main?.id;
    if (!id) {
      const pool = RUN_PLAN.pool.find((p) => wave >= p.from && wave <= p.to)?.ids ?? RUN_PLAN.pool[RUN_PLAN.pool.length - 1].ids;
      const choice = pool.length > 1 ? pool.filter((x) => x !== prev) : pool;
      id = choice[Math.floor(rand() * choice.length)];
    }
    out.push({ kind: 'gladiator', id, wave });
    prev = id;
  }
  return out;
}

/** Lebenspunkte des Gegners: so viele, wie die Welle zählt */
export const waveHp = (wave: number): number => Math.max(1, wave);

/** Belohnung in Shards: Hauptkampf laut Plan, sonst die Standardbelohnung */
export function waveReward(f: FightRef): number {
  if (f.kind !== 'gladiator') return 0;
  const main = RUN_PLAN.main.find((m) => m.id === f.id && (f.wave === undefined || m.wave === f.wave));
  return main ? main.shards : RUN_PLAN.standardShards;
}

/** Ist das ein Hauptkampf (mit Sprüchen, großem Banner)? */
export const isMain = (f: FightRef): boolean => f.kind === 'gladiator' && RUN_PLAN.main.some((m) => m.id === f.id);
