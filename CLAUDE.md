# Arbeitsregeln für Claude in diesem Projekt

Soulstitch ist ein 2D-Roguelike im Browser (TypeScript, Vite, eigener Canvas-Renderer).
**Aktueller Stand, offene Punkte und Entscheidungen: [`docs/STAND.md`](docs/STAND.md) – zuerst lesen.**
Plan: [`docs/ROADMAP.md`](docs/ROADMAP.md). Story-Quellen: `docs/sprachmemos/`, `docs/notizen/`.

## Zusammenarbeit
- Mit dem Nutzer **Deutsch** sprechen, locker und knapp; Code-Kommentare ebenfalls Deutsch.
- Der Nutzer spielt vor allem **auf dem Handy** (quer). Touch-Bedienung immer mitdenken und testen.
- Nach jeder Änderung: Tests laufen lassen, bei sichtbaren Änderungen Screenshots ansehen, Spiel-Link aktualisieren,
  dem Nutzer kurz sagen, was sich ändert und wie man es ausprobiert.
- Erledigte Roadmap-Punkte in `docs/ROADMAP.md` abhaken; größere Änderungen in `docs/STAND.md` nachtragen.

## Git
- Entwickelt wird auf dem Branch **`main-ib86dw`**; dorthin pushen. Nicht auf `main` pushen ohne Rückfrage.
- Commit-Autor: `git -c user.name=CozyIland -c user.email=CozyIland@users.noreply.github.com commit …`
  (nicht die private Mail des Nutzers verwenden).
- Commit-Nachrichten auf Deutsch (ohne Umlaute im Betreff ist ok), mit den Attribution-Zeilen aus dem System-Hinweis.
- CI-Status: `gh api repos/CozyIland/Soulstitch/commits/<sha>/check-runs` (GitHub-MCP-Tools gibt es nicht mehr).

## Befehle
```bash
npm install            # einmalig
npm run typecheck      # tsc
npm test               # Unit-Tests: node --test (KEIN Vitest – npm-Bug beim Installieren)
npm run build          # nach dist/
npx playwright test --workers=4   # Browser-Tests gegen vite preview (startet sich selbst)
npm run check          # alles zusammen
```
- `@playwright/test` ist auf **1.63.0** gepinnt, passend zum vorinstallierten Chromium (`PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers`).
  Nicht `playwright install` ausführen.
- Paketversionen exakt pinnen und nur Versionen nehmen, die mindestens zwei Wochen alt sind.

## Code-Regeln
- **Inhalte gehören in `src/data/*.json`** (Teile, Gegner, Kampf-Reihenfolge und Belohnung, Balance, Texte und Sprüche, Tastenbelegung),
  nicht in den Code. `src/data/index.ts` typisiert sie.
- **Reine Logik ohne Browser** (testbar mit `node --test`): `data/`, `game/stats.ts`, `game/save.ts`, `game/abilities.ts`, `game/currency.ts`,
  `game/gladiator.ts`, `game/world.ts`, `core/keymap.ts`. Diese dürfen nichts importieren, das beim Laden `document`/`window` anfasst.
- Imports mit `.ts`-Endung, Typ-Imports mit `import type`, JSON mit `with { type: 'json' }` (sonst scheitert `node --test`).
- `tsconfig` hat `strict: false` und `noImplicitAny: false` (portierter Prototyp-Code). Achtung: Indexzugriffe wie `obj[2]`
  auf benannte Typen werden dadurch **nicht** geprüft.
- Szenenwechsel nur über `go()` in `src/game/scenes.ts`. Runs über `src/game/run.ts`.
- Spieler-Eingaben über Aktionen (`act`/`actP` in `core/bindings.ts`), nicht über feste Tasten. Touch-Knöpfe melden sich als
  virtuelle Tasten `v:<aktion>`.
- Speicherstand hat eine Versionsnummer (`game/save.ts`, aktuell v5). Bei Formatänderungen Version erhöhen, Migration + Test schreiben.
- Gemeinsamer Grafikstil: Umriss `LW` unabhängig von der Größe, Licht von oben links, Nähte; Farben warm (Welt) + Seelenblau (Seele/Auswahl).
- `window.__dbg` (in `src/debug.ts`) ist die Schnittstelle für Browser-Tests – bei neuen Funktionen dort Hooks ergänzen.

## Veröffentlichen
- **Spiel-Link (privat, für den Nutzer):** https://claude.ai/artifact/HSwMqJZ1DGewi5aPk2qcdM
  Aktualisieren: `rm -rf dist && npm run build`, dann Artifact-Publish mit `file_path: dist/index.html` und
  `files: {"assets/<neu>.js": "dist/assets/<neu>.js", "assets/<alt>.js": null}` (alte JS-Datei entfernen).
  Aus einem neuen Chat heraus zusätzlich `url` angeben (vorher mit `action: read` lesen).
- **Eine Datei zum Verschicken:** das Skript aus `dist/assets/*.js` als `<script type="module">` ans Ende von `<body>` in
  `dist/index.html` einsetzen (Script-Tag im `<head>` entfernen), lokal mit Playwright öffnen und prüfen.
- **GitHub Pages:** Workflow `.github/workflows/pages.yml` veröffentlicht bei Push auf `main`. Pages ist noch nicht eingeschaltet
  (Settings → Pages → Source: GitHub Actions) und `main-ib86dw` ist noch nicht nach `main` gemergt.
