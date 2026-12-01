// Browser-Tests: das Spiel startet, alle Szenen sind erreichbar, der Nahkampf funktioniert,
// und es gibt keine Fehler. Spielkoordinaten (640×360) werden bei 1280×720 mit 2 multipliziert.
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

interface DbgState {
  scene: string; phase: string; n: number; name: string; hp: number; php: number; pb: number; py: number;
  glad: { state: string; atk: string | null; x: number; tx: number; phase: number; revived: boolean; air: number; max: number } | null;
  talk: string | null; drops: number; got: number; wave: number; max: number;
  run: { i: number; shards: number } | null; last: { result: string; shards: number; won: number } | null;
}
type DbgApi = Record<string, (...a: unknown[]) => unknown> & { s: DbgState };
const dbg = (page: Page) => page.evaluate(() => (window as unknown as { __dbg: DbgApi }).__dbg.s);
const call = (page: Page, fn: string, ...args: unknown[]) =>
  page.evaluate(([f, a]) => { (window as unknown as { __dbg: DbgApi }).__dbg[f as string](...(a as unknown[])); }, [fn, args] as const);

/** Ein Klick in Spielkoordinaten; danach ein paar Frames warten, damit das Spiel ihn verarbeitet. */
async function tap(page: Page, x: number, y: number) {
  await page.mouse.click(x * 2, y * 2);
  await page.waitForTimeout(80);
}
const waitScene = (page: Page, scene: string, timeout = 10_000) =>
  expect.poll(async () => (await dbg(page)).scene, { timeout }).toBe(scene);
const waitPhase = (page: Page, phase: string) =>
  expect.poll(async () => (await dbg(page)).phase, { timeout: 10_000 }).toBe(phase);
const save = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('soulstitch-save') ?? 'null'));

/**
 * Nahkampf-Szene: Gladiator greift sofort an, Tasten werden im Browser zeitgenau gedrückt.
 * keys: [ms nach Angriffsbeginn, 'down' | 'up', Taste]
 */
async function duel(page: Page, o: { glad?: string; abilities: string[]; attack: string; keys?: [number, 'down' | 'up', string][] }) {
  await call(page, 'fight', o.glad ?? 'veteran');
  await waitPhase(page, 'play');
  await page.evaluate(({ abilities, attack, keys }) => {
    const d = (window as unknown as { __dbg: DbgApi }).__dbg;
    d.abilities(abilities);
    d.place(260, 1);
    d.gladAt(320);
    d.attack(attack);
    for (const [ms, type, code] of keys) setTimeout(() => window.dispatchEvent(new KeyboardEvent(type === 'down' ? 'keydown' : 'keyup', { code })), ms);
  }, { abilities: o.abilities, attack: o.attack, keys: o.keys ?? [] });
}

let errors: string[];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/');
  await waitScene(page, 'title');
});
test.afterEach(() => expect(errors).toEqual([]));

test.describe('Ablauf', () => {
  test('Titel → Intro → Abgrund', async ({ page }) => {
    await tap(page, 200, 258); // „Spielen“
    await waitScene(page, 'intro');
    for (let i = 0; i < 4; i++) await tap(page, 320, 200);
    await waitScene(page, 'abyss');
  });

  test('Teil kaufen und anlegen wird gespeichert', async ({ page }) => {
    await tap(page, 200, 258);
    for (let i = 0; i < 4; i++) await tap(page, 320, 200);
    await waitScene(page, 'abyss');
    await call(page, 'shards', 100);
    await tap(page, 300, 62 + 4 * 31 + 10);  // Platz „Rechter Arm“
    await tap(page, 500, 62 + 4 * 44 + 20);  // Kanonenarm (5. Karte): auswählen
    await tap(page, 500, 62 + 4 * 44 + 20);  // … und kaufen
    const s = await save(page);
    expect(s.v).toBe(5);
    expect(s.shards).toBe(75);
    expect(s.own.a3).toBe(1);
    expect(s.eq.armR).toBe('a3');
  });

  test('Run: Sieg führt zur nächsten Welle, Tod zurück in den Abgrund', async ({ page }) => {
    await call(page, 'fight', 'rekrut');
    await waitPhase(page, 'play');
    expect((await dbg(page)).wave).toBe(5);
    expect((await dbg(page)).max).toBe(5);       // Welle 5 = 5 Lebenspunkte
    await call(page, 'kill');
    await expect.poll(async () => (await dbg(page)).wave, { timeout: 10_000 }).toBe(6);
    expect((await dbg(page)).max).toBe(6);
    expect((await dbg(page)).run?.i).toBe(1);
    await waitPhase(page, 'play');
    await call(page, 'die');
    await waitScene(page, 'summary');            // Auswertung nach YOU DIED
    expect((await dbg(page)).last?.result).toBe('death');
    expect((await dbg(page)).last?.shards).toBe(10);
    await page.waitForTimeout(700); // Auswertung nimmt Eingaben erst nach 0,6 s an
    await tap(page, 320, 200);
    await waitScene(page, 'descent');
    await waitScene(page, 'abyss');
    const s = await save(page);
    expect(s.best).toBe(1);
    expect(s.shards).toBe(10); // Rekrut ist ein Hauptgegner: eine ganze Essenz
  });

  test('Sieg über den Magier beendet den Run mit Auswertung', async ({ page }) => {
    await call(page, 'fight', 'magier');
    await waitPhase(page, 'talk'); // erst nach dem Intro-Banner
    await call(page, 'kill');
    await expect.poll(async () => (await dbg(page)).drops).toBeGreaterThan(0);
    await waitScene(page, 'summary');
    const s = await dbg(page);
    expect(s.last?.result).toBe('victory');
    expect(s.last?.shards).toBe(20); // zwei ganze Essenzen
    await page.waitForTimeout(700);
    await tap(page, 320, 200);
    await waitScene(page, 'abyss');
    expect((await save(page)).shards).toBe(20);
  });

  test('erster Lauf: der Alte sagt „He actually did it!“, die Essenz wird gutgeschrieben', async ({ page }) => {
    await call(page, 'fight', 'vater');
    await expect.poll(async () => (await dbg(page)).talk).toBe('He actually did it!');
    expect((await dbg(page)).phase).toBe('talk');
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await dbg(page)).talk).not.toBe('He actually did it!');
    await page.screenshot({ path: 'test-results/vater-spruch.png' });
    await call(page, 'kill');
    await expect.poll(async () => (await dbg(page)).wave, { timeout: 10_000 }).toBe(2);
    expect((await dbg(page)).max).toBe(2);
    expect((await dbg(page)).run?.shards).toBe(10);
    const s = await save(page);
    expect(s.shards).toBe(10);
    expect(s.seen).toContain('vater');
    expect(s.runs).toBe(1);
    // zweiter Lauf: ein anderer Spruch
    await call(page, 'fight', 'vater');
    await expect.poll(async () => (await dbg(page)).phase).toBe('talk');
    expect((await dbg(page)).talk).not.toBe('He actually did it!');
  });

  test('Standardgegner und Doppelklinge laufen ohne Fehler', async ({ page }) => {
    test.setTimeout(90_000);
    await call(page, 'god', true);
    const ids = ['keule', 'speer', 'schildwache', 'fechter', 'raufbold', 'schnitter', 'schatten', 'doppelklinge'];
    for (const [k, id] of ids.entries()) {
      await call(page, 'wave', 3 + k, id);
      await waitPhase(page, 'play');
      await page.evaluate(() => { const d = (window as unknown as { __dbg: DbgApi }).__dbg; d.place(260, 1); d.gladAt(330); });
      await page.waitForTimeout(2200);
      await page.screenshot({ path: `test-results/std-${id}.png` });
      const s = await dbg(page);
      expect(s.wave).toBe(3 + k);
      expect(s.max).toBe(3 + k);
    }
  });

  test('Faustkämpfer in Welle 10: zwei Phasen, zusätzliches Leben, danach Lehrmeister im Abgrund', async ({ page }) => {
    test.setTimeout(60_000);
    await call(page, 'god', true);
    await call(page, 'fight', 'faust');
    await waitPhase(page, 'talk');
    expect((await dbg(page)).wave).toBe(10);
    expect((await dbg(page)).max).toBe(10);
    for (let i = 0; i < 4 && (await dbg(page)).phase === 'talk'; i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(350); }
    await waitPhase(page, 'play');
    await page.waitForTimeout(1500);
    await page.screenshot({ path: 'test-results/faust-1.png' });
    // auf 5 Lebenspunkte: schnelle Phase (Ausweichen kann einzelne Treffer schlucken)
    for (let i = 0; i < 40 && (await dbg(page)).hp > 5; i++) { await call(page, 'hitGlad', 1); await page.waitForTimeout(60); }
    await expect.poll(async () => (await dbg(page)).glad?.phase).toBe(0);
    await page.waitForTimeout(1800);
    await page.screenshot({ path: 'test-results/faust-2.png' });
    // „tot“ – steht mit dem zusätzlichen Leben wieder auf
    for (let i = 0; i < 80 && !(await dbg(page)).glad?.revived; i++) { await call(page, 'hitGlad', 1); await page.waitForTimeout(60); }
    expect((await dbg(page)).glad?.revived).toBe(true);
    expect((await dbg(page)).max).toBe(3);
    expect((await dbg(page)).phase).toBe('play');
    await page.waitForTimeout(1600);
    await page.screenshot({ path: 'test-results/faust-3.png' });
    await call(page, 'kill');
    await expect.poll(async () => (await dbg(page)).wave, { timeout: 15_000 }).toBe(11);
    expect((await save(page)).seen).toContain('mentor:faust');
    // Lehrmeister: Fähigkeits-Limit 2 kaufen
    await call(page, 'shards', 60);
    await call(page, 'pile');
    await waitScene(page, 'abyss');
    await tap(page, 387, 20);                 // Knopf „Lehrmeister“
    await page.waitForTimeout(600);
    await page.screenshot({ path: 'test-results/faust-mentor.png' });
    await tap(page, 378, 145);                // „Zwei Fähigkeiten“: auswählen
    await tap(page, 378, 145);                // … und lernen
    const s = await save(page);
    expect(s.limit).toBe(2);
    expect(s.shards).toBe(10);
  });

  test('der Magier: alle Angriffe laufen ohne Fehler', async ({ page }) => {
    await call(page, 'god', true);
    await call(page, 'fight', 'magier');
    await expect.poll(async () => (await dbg(page)).phase).toBe('talk');
    // Sprüche wegtippen
    for (let i = 0; i < 4 && (await dbg(page)).phase === 'talk'; i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(350); }
    await waitPhase(page, 'play');
    for (const atk of ['stoss', 'feger', 'blink']) {
      await page.evaluate((a) => { const d = (window as unknown as { __dbg: DbgApi }).__dbg; d.place(200, 1); d.gladAt(420); d.attack(a); }, atk);
      await page.waitForTimeout(atk === 'blink' ? 600 : 350);
      await page.screenshot({ path: `test-results/magier-${atk}.png` });
      if (atk === 'blink') expect((await dbg(page)).glad?.tx).toBe(156); // hinter der Spielfigur (von ihm aus)
      await page.waitForTimeout(1500);
    }
    expect((await dbg(page)).phase).toBe('play');
  });

  test('Testmodus speichert nichts und zeigt Debug-Werkzeuge', async ({ page }) => {
    await tap(page, 320, 258); // „Testmodus“
    await waitScene(page, 'abyss');
    await expect(page.locator('#dbg')).toBeVisible();
    await tap(page, 300, 62 + 10);           // Kopf
    await tap(page, 500, 62 + 3 * 44 + 20);  // Doppelschädel sofort anlegen
    expect(await page.evaluate(() => localStorage.getItem('soulstitch-save'))).toBeNull();
  });

  test('alter Spielstand (v2) wird übernommen', async ({ page }) => {
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('soulstitch2', JSON.stringify({ best: 4, bones: 33, own: { k2: 1 }, eq: { kopf: 'k2' } }));
    });
    await page.reload();
    await waitScene(page, 'title');
    await call(page, 'fight', 'rekrut');
    await waitPhase(page, 'play');
    await call(page, 'kill');
    await expect.poll(async () => (await save(page))?.shards).toBe(43);
    const s = await save(page);
    expect(s.best).toBe(4);
    expect(s.shards).toBe(33 + 10); // alte Knochen → Shards, Rekrut gibt eine Essenz
    expect(s.eq.kopf).toBe('k2');
  });
});

test.describe('Steuerung', () => {
  test('Übersicht aus dem Startmenü und dem Abgrund, zurück an dieselbe Stelle', async ({ page }) => {
    await tap(page, 440, 258); // „Steuerung“
    await waitScene(page, 'help');
    await tap(page, 320, 200);
    await waitScene(page, 'title');
    await call(page, 'pile');
    await waitScene(page, 'abyss');
    await tap(page, 320, 331); // „? Steuerung“
    await waitScene(page, 'help');
    await page.keyboard.press('Escape');
    await waitScene(page, 'abyss');
  });
});

test.describe('Tasten belegen', () => {
  test('Springen auf U legen: U springt, W nicht mehr – bleibt nach Neuladen', async ({ page }) => {
    await tap(page, 440, 258);           // Steuerung
    await waitScene(page, 'help');
    await page.keyboard.press('KeyT');   // Tasten ändern
    await waitScene(page, 'keys');
    await tap(page, 262 + 62, 64 + 2 * 30 + 12); // Springen, 1. Platz (W)
    await page.waitForTimeout(80);
    await page.keyboard.press('KeyU');
    await page.waitForTimeout(80);
    const keys = await page.evaluate(() => JSON.parse(localStorage.getItem('soulstitch-keys') ?? 'null'));
    expect(keys.jump[0]).toBe('KeyU');
    await page.reload();
    await waitScene(page, 'title');
    await call(page, 'abilities', ['jump']);
    await call(page, 'god', true);
    await call(page, 'fight', 'rekrut');
    await waitPhase(page, 'play');
    const y = async () => (await dbg(page)).py;
    await page.keyboard.press('KeyW');
    await page.waitForTimeout(120);
    expect(await y()).toBe(300);         // W springt nicht mehr
    await page.keyboard.down('KeyU');
    await page.waitForTimeout(150);
    expect(await y()).toBeLessThan(300); // U springt
    await page.keyboard.up('KeyU');
  });

  test('Standard stellt die Belegung wieder her', async ({ page }) => {
    await page.evaluate(() => localStorage.setItem('soulstitch-keys', JSON.stringify({ jump: ['KeyU', null] })));
    await page.reload();
    await waitScene(page, 'title');
    await tap(page, 440, 258);
    await page.keyboard.press('KeyT');
    await waitScene(page, 'keys');
    await tap(page, 320 - 75, 306);      // Standard
    const keys = await page.evaluate(() => JSON.parse(localStorage.getItem('soulstitch-keys') ?? 'null'));
    expect(keys.jump).toEqual(['KeyW', 'Space']);
  });
});

test.describe('Menüs', () => {
  test('Pause im Kampf: Weiter und Hauptmenü', async ({ page }) => {
    await call(page, 'fight', 'rekrut');
    await waitPhase(page, 'play');
    await call(page, 'place', 120, 1); // Abstand zum Gladiator
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    const hp = (await dbg(page)).php;
    await page.waitForTimeout(1500); // pausiert: der Gladiator greift nicht an
    expect((await dbg(page)).php).toBe(hp);
    await tap(page, 320, 120 + 16);          // Weiter
    await call(page, 'god', true);           // zwischen Weiter und erneuter Pause darf er nicht sterben
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
    await tap(page, 320, 120 + 3 * 40 + 16); // Hauptmenü
    await waitScene(page, 'title');
    expect((await dbg(page)).run).toBeNull();
  });

  test('Pause → Steuerung → zurück in den pausierten Kampf', async ({ page }) => {
    await call(page, 'fight', 'rekrut');
    await waitPhase(page, 'play');
    await tap(page, 616, 66);                // Pause-Knopf
    await tap(page, 320, 120 + 40 + 16);     // Steuerung
    await waitScene(page, 'help');
    await page.keyboard.press('Escape');
    await waitScene(page, 'fight');
    expect((await dbg(page)).name).toBe('Rekrut'); // derselbe Kampf läuft weiter
  });

  test('Abgrund: zurück zum Hauptmenü, Testmodus wird verlassen', async ({ page }) => {
    await tap(page, 320, 258);  // Testmodus
    await waitScene(page, 'abyss');
    await tap(page, 369, 331);  // „‹ Menü“
    await waitScene(page, 'title');
    await expect(page.locator('#dbg')).toBeHidden();
  });
});

test.describe('Körper und Archetypen', () => {
  /** Kampf mit einem bestimmten Körper; die Fähigkeiten bestimmt der Körper selbst (kein Debug-Zwang). */
  async function bodyDuel(page: Page, eq: Record<string, string>, attack: string, keys: [number, 'down' | 'up', string][]) {
    await call(page, 'abilities', null);
    await call(page, 'equip', eq);
    await call(page, 'sel', []);
    await call(page, 'fight', 'veteran');
    await waitPhase(page, 'play');
    await page.evaluate(({ attack, keys }) => {
      const d = (window as unknown as { __dbg: DbgApi }).__dbg;
      d.place(260, 1); d.gladAt(320); d.attack(attack);
      for (const [ms, type, code] of keys) setTimeout(() => window.dispatchEvent(new KeyboardEvent(type === 'down' ? 'keydown' : 'keyup', { code })), ms);
    }, { attack, keys });
  }
  const BLOCK = { armL: 'a4', armR: 'a4', beinL: 'l0', beinR: 'l0' }; // Schildarme (+ Läuferbeine, aber Block ist stärker gewählt)
  const JUMP = { armL: 'a0', armR: 'a0', beinL: 'l3', beinR: 'l3' };   // Froschbeine

  test('Block-Körper blockt den Hieb', async ({ page }) => {
    await call(page, 'sel', ['block']);
    await bodyDuel(page, BLOCK, 'hieb', [[0, 'down', 'KeyK'], [1100, 'up', 'KeyK']]);
    await page.waitForTimeout(1300);
    expect((await dbg(page)).phase).toBe('play');
  });

  test('Block-Körper kann nicht springen: der Fegeschlag trifft', async ({ page }) => {
    await bodyDuel(page, BLOCK, 'feger', [[460, 'down', 'Space'], [900, 'up', 'Space']]);
    await waitPhase(page, 'dead');
  });

  test('Sprung-Körper springt über den Fegeschlag', async ({ page }) => {
    await bodyDuel(page, JUMP, 'feger', [[460, 'down', 'Space'], [900, 'up', 'Space']]);
    await page.waitForTimeout(1500);
    expect((await dbg(page)).phase).toBe('play');
  });

  test('Sprung-Körper kann nicht blocken: der Hieb trifft', async ({ page }) => {
    await bodyDuel(page, JUMP, 'hieb', [[0, 'down', 'KeyK']]);
    await waitPhase(page, 'dead');
  });

  test('Fähigkeit im Abgrund wählen (Limit 1)', async ({ page }) => {
    await tap(page, 200, 258);
    for (let i = 0; i < 4; i++) await tap(page, 320, 200);
    await waitScene(page, 'abyss');
    await call(page, 'equip', { armL: 'a4', armR: 'a4' }); // Block + Ausweichen verfügbar
    await tap(page, 14 + 32, 292);  // Chip „Block“
    expect((await save(page)).sel[0]).toBe('block');
    await tap(page, 154 + 32, 292); // Chip „Dash“
    expect((await save(page)).sel[0]).toBe('dodge');
  });
});

test.describe('Nahkampf und Fähigkeiten', () => {
  test('Combo aus drei Schlägen trifft den Gladiator', async ({ page }) => {
    await call(page, 'fight', 'rekrut');
    await waitPhase(page, 'play');
    await call(page, 'god', true);
    await page.evaluate(() => {
      const d = (window as unknown as { __dbg: DbgApi }).__dbg;
      d.place(300, 1); d.gladAt(330);
      for (const ms of [0, 260, 520]) setTimeout(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ' }));
        setTimeout(() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyJ' })), 40);
      }, ms);
    });
    await page.waitForTimeout(1300);
    expect((await dbg(page)).hp).toBe(5 - 4); // Rekrut in Welle 5 = 5 Lebenspunkte; 1 + 1 + 2 Schaden
  });

  test('ohne Fähigkeit trifft der Hieb', async ({ page }) => {
    await duel(page, { abilities: [], attack: 'hieb' });
    await waitPhase(page, 'dead');
  });

  test('Blocken hält den Hieb', async ({ page }) => {
    await duel(page, { abilities: ['block'], attack: 'hieb', keys: [[0, 'down', 'KeyK'], [1100, 'up', 'KeyK']] });
    await page.waitForTimeout(1300);
    const s = await dbg(page);
    expect(s.phase).toBe('play');
    expect(s.php).toBe(1);
  });

  test('Parade kurz vor dem Treffer lässt den Gladiator taumeln', async ({ page }) => {
    await duel(page, { abilities: ['block'], attack: 'hieb', keys: [[470, 'down', 'KeyK'], [1000, 'up', 'KeyK']] });
    await expect.poll(async () => (await dbg(page)).glad?.state, { timeout: 2000 }).toBe('stagger');
    expect((await dbg(page)).php).toBe(1);
  });

  test('der Fegeschlag geht durch den Block', async ({ page }) => {
    await duel(page, { abilities: ['block'], attack: 'feger', keys: [[0, 'down', 'KeyK']] });
    await waitPhase(page, 'dead');
  });

  test('Springen über den Fegeschlag', async ({ page }) => {
    await duel(page, { abilities: ['jump'], attack: 'feger', keys: [[460, 'down', 'Space'], [900, 'up', 'Space']] });
    await page.waitForTimeout(1500);
    const s = await dbg(page);
    expect(s.phase).toBe('play');
    expect(s.php).toBe(1);
  });

  test('Ausweichen durch den Hieb', async ({ page }) => {
    await duel(page, { abilities: ['dodge'], attack: 'hieb', keys: [[480, 'down', 'ShiftLeft'], [560, 'up', 'ShiftLeft']] });
    await page.waitForTimeout(1300);
    const s = await dbg(page);
    expect(s.phase).toBe('play');
    expect(s.php).toBe(1);
  });

  test('Springen über den Sturmangriff', async ({ page }) => {
    // Sturmangriff aus der Ferne: Gladiator steht weit weg
    await call(page, 'fight', 'veteran');
    await waitPhase(page, 'play');
    await page.evaluate(() => {
      const d = (window as unknown as { __dbg: DbgApi }).__dbg;
      d.abilities(['jump']); d.place(200, 1); d.gladAt(440); d.attack('sturm');
      // Ankündigung 0,65 s, dann ~240 Einheiten bei 330/s: Sprung kurz vor dem Zusammenstoß
      setTimeout(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })), 1020);
      setTimeout(() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' })), 1500);
    });
    await page.waitForTimeout(2200);
    const s = await dbg(page);
    expect(s.phase).toBe('play');
    expect(s.php).toBe(1);
  });
});

test.describe('alte Bosse (Magie-Vorschau)', () => {
  test('alle alten Bosse laufen ohne Fehler', async ({ page }) => {
    test.setTimeout(120_000);
    await call(page, 'god', true);
    for (let n = 1; n <= 30; n++) {
      await call(page, 'fight', n);
      await page.waitForTimeout(3000); // Intro-Banner (1,7 s) + erste Angriffe
      expect((await dbg(page)).n).toBe(1);
      expect((await dbg(page)).name).not.toBe('');
    }
  });

  test('Sieg über den letzten alten Boss beendet den Run', async ({ page }) => {
    await call(page, 'fight', 30);
    await waitPhase(page, 'play');
    await call(page, 'kill');
    await waitScene(page, 'summary');
  });
});

test.describe('Handy', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

  const point = async (page: Page, x: number, y: number) => {
    const box = (await page.locator('canvas').boundingBox())!;
    return { x: box.x + (x / 640) * box.width, y: box.y + (y / 360) * box.height };
  };

  test('Touch: rechts tippen schlägt zu', async ({ page }) => {
    const t = await point(page, 200, 258);
    await page.touchscreen.tap(t.x, t.y);
    await waitScene(page, 'intro');
    await call(page, 'fight', 'rekrut');
    await waitPhase(page, 'play');
    await call(page, 'god', true);
    await call(page, 'place', 300, 1);
    await call(page, 'gladAt', 330);
    const cdp = await page.context().newCDPSession(page);
    const p = await point(page, 500, 150);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 1 }] });
    await page.waitForTimeout(120);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect.poll(async () => (await dbg(page)).hp, { timeout: 2000 }).toBeLessThan(14);
  });

  test('Touch: BLOCK-Knopf halten blockt', async ({ page }) => {
    await call(page, 'fight', 'veteran');
    await waitPhase(page, 'play');
    await call(page, 'abilities', ['block']);
    await page.waitForTimeout(100); // Knöpfe werden im nächsten Frame angelegt
    await call(page, 'place', 260, 1);
    await call(page, 'gladAt', 320);
    const cdp = await page.context().newCDPSession(page);
    const b = await point(page, 600, 250);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x, y: b.y, id: 2 }] });
    await call(page, 'attack', 'hieb');
    await page.waitForTimeout(1200);
    const s = await dbg(page);
    expect(s.php).toBe(1);
    expect(s.phase).toBe('play');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  });

  test('Touch: Magie-Schüsse gegen alte Bosse', async ({ page }) => {
    await call(page, 'fight', 1);
    await waitPhase(page, 'play');
    const cdp = await page.context().newCDPSession(page);
    const p = await point(page, 500, 200);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 1 }] });
    await expect.poll(async () => (await dbg(page)).pb, { timeout: 3000 }).toBeGreaterThan(0);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  });
});
