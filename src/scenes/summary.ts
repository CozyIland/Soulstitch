// Run-Ende: Auswertung des Laufs – welche Kämpfe gewonnen, wie viel Essenz eingesammelt.
// Nach dem Tod geht es danach hinab zum Leichenhaufen, nach dem Sieg zurück in den Abgrund.
import { ctx } from '../core/canvas.ts';
import { W, H } from '../core/constants.ts';
import { clamp } from '../core/util.ts';
import { G } from '../core/state.ts';
import { beep } from '../core/audio.ts';
import { touch, mouse, ok } from '../core/input.ts';
import { txt, rr } from '../render/draw.ts';
import { drawStage } from '../render/backgrounds.ts';
import { soulFlame, soulTrail } from '../render/soul.ts';
import { TEXTS, fightName, fmt } from '../data/index.ts';
import { R } from '../game/run.ts';
import { prof } from '../game/profile.ts';
import { moneyTxt } from '../game/currency.ts';
import { go } from '../game/scenes.ts';
import type { Scene } from '../game/scenes.ts';

const S = TEXTS.summary, MAX_ROWS = 6;
let t = 0;

function update(dt: number): void {
  t += dt;
  if (t < .6 || !(ok() || mouse.click)) return;
  beep(440, .06);
  const run = R.last;
  if (run?.result === 'victory') go('abyss', TEXTS.abyss.victory);
  else go('descent', fmt(TEXTS.abyss.death, { name: run?.killer || '?' }));
}

function draw(): void {
  const run = R.last, win = run?.result === 'victory', a = clamp(t / .5, 0, 1);
  if (win) { drawStage(); ctx.fillStyle = 'rgba(8,5,7,.78)'; ctx.fillRect(0, 0, W, H); }
  else {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    const sx = 96 + Math.sin(G.time * 1.3) * 4, sy = 160 + Math.sin(G.time * 2.1) * 5;
    soulTrail(sx, sy, .8); soulFlame(sx, sy, .9);
  }
  ctx.globalAlpha = a;
  txt(win ? TEXTS.victory.headline : S.death, W / 2, 18, win ? '#ffd040' : '#c8b8a8', 'center', 30, true, true);
  if (win) txt(TEXTS.victory.lines.join('  '), W / 2, 56, '#f0e8d0', 'center', 12, false, true);
  if (!run) { ctx.globalAlpha = 1; return; }

  // Kämpfe: bei langen Listen (alte Bosse im Testmodus) nur die letzten bis zum erreichten Kampf
  const last = win ? run.fights.length - 1 : run.i, from = Math.max(0, last - MAX_ROWS + 1);
  const rows = run.fights.slice(from, from + MAX_ROWS);
  const x0 = 180, w = 300, y0 = 82, rh = 26;
  rr(ctx, x0 - 12, y0 - 8, w + 24, rows.length * rh + 14, 8); ctx.fillStyle = 'rgba(20,14,16,.85)'; ctx.fill();
  ctx.strokeStyle = 'rgba(240,224,176,.25)'; ctx.lineWidth = 1.2; ctx.stroke();
  rows.forEach((f, k) => {
    const i = from + k, y = y0 + k * rh;
    const state = i < run.won ? 'won' : i === run.i && !win ? 'lost' : 'open';
    const col = state === 'won' ? '#f0e8d0' : state === 'lost' ? '#ff7060' : '#6e625c';
    txt(String(i + 1), x0, y, '#9a8a80', 'left', 12, true);
    txt(fightName(f), x0 + 22, y, col, 'left', 14, state !== 'open');
    txt(state === 'won' ? '✓ ' + S.won : state === 'lost' ? '✕ ' + S.lost : S.open, x0 + 196, y + 1, col, 'left', 11, true);
    if (run.got[i]) txt('+' + moneyTxt(run.got[i]), x0 + w, y, '#8fe6ff', 'right', 13, true);
  });
  const ty = y0 + rows.length * rh + 18;
  txt(fmt(S.total, { money: moneyTxt(run.shards) }), W / 2, ty, '#8fe6ff', 'center', 16, true);
  txt(fmt(S.bank, { money: prof.test ? '◆∞' : moneyTxt(prof.save.shards) }), W / 2, ty + 24, '#9a8a80', 'center', 12, true);
  ctx.globalAlpha = 1;
  if (t > .6 && (G.time * 2 | 0) % 2) txt((win ? S.nextVictory : S.nextDeath).replace('Tippen / Enter', touch.mode ? 'Tippen' : 'Enter'), W / 2, H - 30, '#fff', 'center', 13, true);
}

export const summaryScene: Scene = {
  enter() { t = 0; },
  update,
  draw,
};
