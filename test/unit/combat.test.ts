// Kampflogik ohne Browser: Treffer-Auflösung der Fähigkeiten und der Gladiator.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveHit, ABILITY_IDS, JUMP, DODGE, BLOCK } from '../../src/game/abilities.ts';
import type { Intent } from '../../src/game/abilities.ts';
import { createGlad, updateGlad, gladAttackBox, hurtGlad, forceAttack, gladDeflected, enraged } from '../../src/game/gladiator.ts';
import { overlap, playerBox } from '../../src/game/world.ts';
import type { Player } from '../../src/game/world.ts';
import { computeStats } from '../../src/game/stats.ts';
import { defaultEquip } from '../../src/game/save.ts';
import { GLADIATOR, GLADIATORS, GLAD_ATTACKS, RUN_PLAN, SPEECH, BALANCE } from '../../src/data/index.ts';
import { buildRun, waveHp, waveReward, isMain } from '../../src/game/waves.ts';
import { GY, AR } from '../../src/core/constants.ts';

const player = (o: Partial<Player> = {}): Player => ({
  x: 260, y: GY, vy: 0, vx: 0, gnd: true, hp: 1, inv: 0, iv: 0, cd: 0, dcd: 0, dashT: 0, jb: 0,
  mf: 1, f: 1, run: 0, aim: 0, jumps: 0, hits: 0, horned: true, hurt: false,
  blocking: false, blockT: 0, atk: null, combo: 0, comboT: 0, buf: 0, ...o,
});
const intent = (o: Partial<Intent> = {}): Intent => ({
  move: 0, jumpPressed: false, jumpHeld: false, dodgePressed: false, blockHeld: false,
  attackPressed: false, attackHeld: false, aimX: null, aimY: null, ...o,
});
const st = computeStats(defaultEquip());
const all = ABILITY_IDS;

test('Treffer-Auflösung: Block nur von vorn und nur, wenn blockbar', () => {
  const p = player({ blocking: true, blockT: 0.5, f: 1 });
  assert.equal(resolveHit(p, { x: 300, dmg: 1, blockable: true }, all), 'block');
  assert.equal(resolveHit(p, { x: 200, dmg: 1, blockable: true }, all), 'hit');   // von hinten
  assert.equal(resolveHit(p, { x: 300, dmg: 1, blockable: false }, all), 'hit');  // Fegeschlag
  assert.equal(resolveHit(p, { x: 300, dmg: 1, blockable: true }, ['jump', 'dodge']), 'hit'); // Block nicht aktiv
});

test('Treffer-Auflösung: Parade im frühen Block-Fenster, Ausweichen schlägt alles', () => {
  assert.equal(resolveHit(player({ blocking: true, blockT: 0.05 }), { x: 300, dmg: 1, blockable: true }, all), 'parry');
  assert.equal(resolveHit(player({ iv: 0.2 }), { x: 300, dmg: 1, blockable: false }, all), 'evade');
  assert.equal(resolveHit(player({ iv: 0.2 }), { x: 300, dmg: 1, blockable: false }, ['block']), 'hit');
});

test('Fähigkeiten: Sprung nur vom Boden, Dash mit Abklingzeit, Block nur am Boden', () => {
  const p = player();
  JUMP.update(p, intent({ jumpPressed: true }), st, 1 / 60);
  assert.ok(p.vy < 0 && !p.gnd);
  const q = player();
  DODGE.update(q, intent({ dodgePressed: true }), st, 1 / 60);
  assert.ok(q.dashT > 0 && q.iv > 0 && q.dcd > 0);
  const r = player({ gnd: false });
  BLOCK.update(r, intent({ blockHeld: true }), st, 1 / 60);
  assert.equal(r.blocking, false);
});

test('Fegeschlag trifft am Boden, nicht im Sprung', () => {
  const g = createGlad(GLADIATOR.veteran, 320);
  forceAttack(g, 'feger', 260);
  while (g.state === 'tele') updateGlad(g, 1 / 60, 260);
  const box = gladAttackBox(g)!;
  assert.ok(box, 'Angriff aktiv');
  assert.ok(overlap(box, playerBox(player())));
  assert.ok(!overlap(box, playerBox(player({ y: GY - 40, gnd: false }))));
});

test('Gladiator: Ankündigung → Angriff → Erholung', () => {
  const g = createGlad(GLADIATOR.rekrut, 320);
  forceAttack(g, 'hieb', 260);
  assert.equal(g.state, 'tele');
  const seen = new Set<string>();
  for (let i = 0; i < 180; i++) { updateGlad(g, 1 / 60, 260); seen.add(g.state); }
  assert.ok(seen.has('act') && seen.has('rec'), [...seen].join());
  assert.equal(g.f, -1); // schaut zur Spielfigur
});

test('Gladiator: Parade lässt taumeln, Schild hält Treffer von vorn ab', () => {
  const g = createGlad(GLADIATOR.champion, 320);
  forceAttack(g, 'hieb', 260);
  gladDeflected(g, true);
  assert.equal(g.state, 'stagger');
  g.state = 'guard'; g.f = -1;
  const front = hurtGlad(g, 1, 1, 50, false);   // Schlag von links (Spieler links, Schlag nach rechts)
  assert.equal(front.ok, false);
  const back = hurtGlad(g, 1, -1, 50, false);   // von hinten
  assert.equal(back.ok, true);
});

test('Gladiator: drei schnelle Treffer oder ein schwerer Treffer unterbrechen', () => {
  const g = createGlad(GLADIATOR.rekrut, 320); // Rekrut hebt nie den Schild
  g.state = 'rec';
  hurtGlad(g, 1, 1, 50, false); hurtGlad(g, 1, 1, 50, false);
  const r = hurtGlad(g, 1, 1, 50, false);
  assert.equal(r.ev, 'stagger');
  const h = createGlad(GLADIATOR.rekrut, 320);
  h.state = 'walk';
  assert.equal(hurtGlad(h, 2, 1, 170, true).ev, 'stagger');
});

test('Daten: Gladiatoren, Angriffe und Kampf-Reihenfolge sind gültig', () => {
  for (const m of RUN_PLAN.main) assert.ok(GLADIATOR[m.id], m.id);
  for (const p of RUN_PLAN.pool) for (const id of p.ids) assert.ok(GLADIATOR[id]?.std, `${id}: Standardgegner?`);
  for (const g of GLADIATORS) {
    assert.ok(g.hp > 0 && g.speed > 0, g.id);
    assert.ok(g.pause[0] <= g.pause[1], g.id);
    for (const a of g.attacks) assert.ok(GLAD_ATTACKS[a], `${g.id}: ${a}`);
  }
  for (const [id, a] of Object.entries(GLAD_ATTACKS)) {
    assert.ok(a.tele > 0 && a.act > 0 && a.rec > 0, id);
    assert.ok(!(a.low && a.blockable), `${id}: tiefe Angriffe sollen nicht blockbar sein`);
  }
  assert.equal(BALANCE.melee.combo.length, 3);
});

test('Lauf: 25 Wellen, Welle n hat n Lebenspunkte, Hauptkämpfe an festen Stellen', () => {
  const run = buildRun();
  assert.equal(run.length, 25);
  run.forEach((f, i) => assert.equal(f.kind === 'gladiator' && f.wave, i + 1));
  assert.equal(waveHp(1), 1);
  assert.equal(waveHp(25), 25);
  const at = (w: number) => { const f = run[w - 1]; return f.kind === 'gladiator' ? f.id : ''; };
  assert.deepEqual([1, 5, 10, 15, 20, 25].map(at), ['vater', 'rekrut', 'veteran', 'champion', 'doppelklinge', 'magier']);
  // dazwischen nur Standardgegner, nie zweimal derselbe hintereinander
  for (let w = 2; w <= 24; w++) {
    if ([5, 10, 15, 20].includes(w)) continue;
    assert.ok(GLADIATOR[at(w)].std, `Welle ${w}: ${at(w)}`);
    assert.notEqual(at(w), at(w - 1));
  }
  // Belohnung: Hauptgegner eine ganze Essenz (Magier zwei), Standardgegner ein Shard
  assert.equal(waveReward(run[0]), 10);
  assert.equal(waveReward(run[1]), 1);
  assert.equal(waveReward(run[24]), 20);
  assert.ok(isMain(run[0]) && !isMain(run[1]));
  assert.equal(SPEECH.vater.first[0], 'He actually did it!');
  for (const [id, sp] of Object.entries(SPEECH)) {
    assert.ok(GLADIATOR[id], `Sprüche für unbekannten Gegner ${id}`);
    assert.ok(sp.first.length > 0 && sp.defeat.length > 0, id);
  }
});

test('Standardgegner haben unterschiedliche Movesets', () => {
  const std = GLADIATORS.filter((g) => g.std);
  assert.ok(std.length >= 5);
  const sets = new Set(std.map((g) => [...new Set(g.attacks)].sort().join('+')));
  assert.ok(sets.size >= 5, [...sets].join(' | '));
});

test('Schattenschritt: der Magier taucht hinter der Spielfigur auf und trifft zu beiden Seiten', () => {
  const g = createGlad(GLADIATOR.magier, 470);
  forceAttack(g, 'blink', 200);
  assert.equal(g.tx, 156); // hinter der Spielfigur (von ihm aus gesehen)
  let ev: string[] = [];
  for (let i = 0; i < 100 && g.state === 'tele'; i++) ev = updateGlad(g, 0.02, 200);
  assert.equal(g.state, 'act');
  assert.ok(ev.includes('blink'));
  assert.equal(g.x, 156);
  assert.equal(g.f, 1); // schaut zur Spielfigur
  const box = gladAttackBox(g)!;
  assert.ok(overlap(box, playerBox(player({ x: 200 }))), 'trifft die Spielfigur');
  assert.ok(overlap(box, playerBox(player({ x: 115 }))), 'trifft auch hinter ihm');
  assert.ok(!overlap(box, playerBox(player({ x: 200, y: GY - 30 }))), 'drüberspringen geht');
});

test('der Magier wird ab halben Lebenspunkten wütend', () => {
  const g = createGlad(GLADIATOR.magier);
  assert.equal(enraged(g), false);
  g.hp = Math.floor(g.max / 2);
  assert.equal(enraged(g), true);
  assert.equal(enraged(createGlad(GLADIATOR.rekrut)), false);
});

test('der Alte stolpert, wenn er beim Sturmangriff gegen die Wand rennt', () => {
  const g = createGlad(GLADIATOR.vater, AR - 60);
  forceAttack(g, 'sturm', AR - 10);
  const ev: string[] = [];
  for (let i = 0; i < 200 && g.state !== 'stagger'; i++) ev.push(...updateGlad(g, 0.02, AR - 10));
  assert.equal(g.state, 'stagger');
  assert.ok(ev.includes('trip'));
});
