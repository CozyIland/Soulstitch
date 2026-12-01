# Soulstitch – Stand

> Zuletzt aktualisiert: 01.12.2026 · Branch `main-ib86dw` · letzter Spiel-Commit `45eb311`
> Spielen: https://claude.ai/artifact/HSwMqJZ1DGewi5aPk2qcdM (privat, nur für den Besitzer)

## Kurz
2D-Roguelike im Browser (PC und Handy quer). Eine künstliche Seele näht sich Körper aus Leichenteilen und kämpft im
Knochenkolosseum gegen Gladiatoren. Nach dem Tod sinkt die Seele in den Leichenhaufen und sucht sich einen neuen Körper.

## Fertig

| Roadmap | Inhalt |
|---|---|
| Phase 0 – Fundament | TypeScript + Vite, Module, Inhalte als JSON, Szenen-Zustandsmaschine, versionierter Speicherstand, Debug-Panel, Unit- und Browser-Tests, CI auf GitHub |
| Phase 1 – Nahkampf | 3er-Combo, Luftangriff, Blocken/Springen/Ausweichen als Module, Parade, Hitstop/Rückstoß/Funken; Gladiator mit Hieb (blockbar), Fegeschlag (nicht blockbar), Sturmangriff; Rekrut → Veteran → Champion |
| Phase 2 – Körper und Archetypen | Teile mit Archetyp-Punkten, Größe (→ Herzen), Gewicht (→ Tempo/Sprung); Fähigkeit ab 2 Punkten, Stufe II ab 4; Fähigkeits-Limit 1; Chips im Leichenhaufen zur Wahl |

**Außerdem:**
- **Todessequenz:** Die Seele steigt als blauer Geist auf, dann erscheint YOU DIED. Danach sinkt sie durch den Schacht und fährt in den neuen Körper.
- **Grafikstil:** einheitlich für Arena, Gruft, Figur und Gladiatoren.
- **Testmodus** im Startmenü: alle Teile frei, Start-Kampf wählbar, die alten 30 Schuss-Bosse als „Magie-Vorschau“, Debug-Panel 🛠.
- **Steuerung:** eigene Übersichtsseite, die Tastenbelegung am PC ist frei wählbar. Im Kampf gibt es ein Pause-Menü (Weiter, Steuerung, Lauf abbrechen, Hauptmenü), im Leichenhaufen einen Knopf „‹ Menü“.
- **Fehlende Fähigkeiten:** Im Kampf sind sie ausgegraut, beim Drücken erscheint ein Hinweis, welche Teile fehlen.
- **Handy:** Vollbild beim ersten Tippen, Hinweis „quer halten“, Touch-Knöpfe für Block, Dash und Sprung.

**Tests:** 35 Unit-Tests (`node --test`), 30 Browser-Tests (Playwright), CI-Workflow auf GitHub.

## Offen / als Nächstes
- **Phase 3 – Run und Währung:** Vater als erster Kampf, Gladiatoren, Magier als Endgegner, Shards/Essenz statt Knochen,
  Essenz-Tropfen, die nur die Seele sieht (siehe Roadmap).
- **GitHub Pages:** Der Nutzer muss Pages einschalten (Settings → Pages → Source: GitHub Actions), und `main-ib86dw` muss nach `main`
  (Pull Request, nur auf Wunsch des Nutzers).
- **Offene Fragen** in `docs/ROADMAP.md`, Abschnitt 8 (u. a. Run-Länge, Belohnungen, Endkampf gegen den körperlosen Gott,
  Name „Soulstitch“ vs. „Soulstich“).
- **Balancing ungetestet von Menschen:** Ein Bot mit 0,25 s Reaktionszeit und 1 Herz schafft Rekrut und Veteran, nicht den Champion.
- **Startkörper** hat nur Ausweichen (Läuferbeine). Vorschlag an den Nutzer, noch nicht entschieden: mit Schildarmen starten.
- Krähenschädel und Doppelschädel wirken nur bei der Magie (alte Bosse) – mit Akt II (Magie) sinnvoll machen.
- Musik: Platzhalter-Töne per Web Audio; echte Musik soll ein Musiker aus dem Umfeld des Nutzers machen (Phase 8).

## Entscheidungen
- **2D im Browser** bleiben (statt Godot): Handy per Link, Claude kann selbst testen.
- **Vitest** lässt sich wegen eines npm-Fehlers nicht installieren → Unit-Tests mit `node --test`.
- **Leichenhaufen nur zwischen Läufen**, nicht nach jedem Kampf. Herzen füllen sich vor jedem Kampf.
- **Alte Schuss-Bosse** bleiben nur im Testmodus (Vorschau auf die Magie), der normale Run ist Nahkampf.
- **„YOU DIED“** auf Englisch, wie vom Nutzer gewünscht.
- **Tastenbelegung** getrennt vom Spielstand gespeichert (`soulstitch-keys`); Escape bleibt fest für die Pause.

## Wichtige Dateien
| Was | Wo |
|---|---|
| Inhalte (Teile, Gladiatoren, Balance, Texte, Tasten) | `src/data/*.json` |
| Kampf, Spielfigur, Gladiator, Fähigkeiten | `src/game/fight.ts`, `player.ts`, `gladiator.ts`, `abilities.ts` |
| Körperwerte, Speicherstand | `src/game/stats.ts`, `save.ts`, `profile.ts` |
| Leichenhaufen, Titel/Hilfe, Tasten | `src/scenes/abyss.ts`, `title.ts`, `keys.ts` |
| Zeichnen | `src/render/` |
| Tests | `test/unit/`, `test/e2e/game.spec.ts` |
| Story-Quellen | `docs/sprachmemos/`, `docs/notizen/` |
