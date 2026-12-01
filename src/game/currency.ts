// Währung: Shards und Seelenessenz (10 Shards = 1 Essenz). Gespeichert wird nur die Zahl der Shards.
// Reine Logik ohne Browser.
import { SHARDS_PER_ESSENCE } from '../data/index.ts';

export const ESSENCE_ICON = '◆';
export const SHARD_ICON = '◇';

/** Zerlegt Shards in ganze Essenzen und übrige Shards. */
export function split(shards: number): { essence: number; shards: number } {
  const n = Math.max(0, Math.floor(shards));
  return { essence: Math.floor(n / SHARDS_PER_ESSENCE), shards: n % SHARDS_PER_ESSENCE };
}

/** Kurzschreibweise, z. B. „◆2 ◇5“, „◆1“ oder „◇3“. */
export function moneyTxt(shards: number): string {
  const m = split(shards);
  if (m.essence && m.shards) return ESSENCE_ICON + m.essence + ' ' + SHARD_ICON + m.shards;
  if (m.essence) return ESSENCE_ICON + m.essence;
  return SHARD_ICON + m.shards;
}

/**
 * Wie eine Belohnung als Tropfen aus dem Gegner fällt: große Tropfen für ganze Essenzen, kleine für Shards.
 * Gibt die Werte der einzelnen Tropfen zurück (Summe = shards).
 */
export function dropValues(shards: number): number[] {
  const m = split(shards);
  return [...Array(m.essence).fill(SHARDS_PER_ESSENCE), ...Array(m.shards).fill(1)];
}
