# Soulstitch – Stand

> Zuletzt aktualisiert: 01.12.2026 · Branch `main-ib86dw` · Phase 3 fertig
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
| Phase 3 – Run und Währung | Run aus 25 Wellen, Hauptkämpfe Alter → Rekrut → Veteran → Champion → Doppelklinge → Magier, dazwischen Standardgegner; Shards/Essenz statt Knochen; Essenz-Tropfen zum Einsammeln; Sprechblasen; Auswertung am Run-Ende |

**Phase 3 im Detail:**
- **25 Wellen** (Wunsch des Nutzers): Der Gegner in Welle n hat n Lebenspunkte. Hauptkämpfe bei Welle 1 (Der Alte), 5 (Rekrut),
  10 (Der Faustkämpfer), 15 (Champion), 20 (Die Doppelklinge, neu) und 25 (Magier). Dazwischen Standardgegner, pro Lauf zufällig aus dem Pool
  des Wellenbereichs (`run.json` → `pool`, Logik `game/waves.ts`): Keulenträger, Speerträger, Schildwache, Fechter, Raufbold,
  Schnitter (Sense), Schattenläufer, Veteran – jeweils mit eigenem Moveset und eigener Waffe.
- **Der Faustkämpfer** (Welle 10, Lehrmeister 1, Vorgaben vom Nutzer): Jab, Haken, Aufwärtshaken (trifft auch in der Luft),
  Vorstoß, Satz (springt auf deine Stelle), Deckung, Ausweichen mit Konter, feste Angriffsmuster.
  Phase 1 (10–6 LP): langsam, 2 Schaden. Phase 2 (5–1 LP): sehr schnell, 1 Schaden, weicht aus. Danach steht er mit einem
  zusätzlichen Leben (3 LP, „Zweiter Wind“) wieder auf: noch schneller, wieder 2 Schaden. Alles in `gladiators.json` (`phases`, `revive`).
  Gegner-Logik dafür allgemein: Phasen, zusätzliches Leben, Ausweichen, Muster, fester Schaden – für spätere Gegner nutzbar.
- **Lehrmeister im Abgrund** (`scenes/mentor.ts`, `data/mentors.json`): Nach dem ersten Sieg über den Faustkämpfer gibt es im
  Leichenhaufen den Knopf „Lehrmeister“ (Taste L). Er verkauft das Fähigkeits-Limit: 2 Fähigkeiten gleichzeitig (◆5), alle 3 (◆15).
- **Belohnung:** Hauptgegner 1 Essenz (Magier 2), Standardgegner 1 Shard. Ganzer Lauf: 79 Shards (7,9 Essenz).
- **Der Alte** (= der Vater, Name verrät noch nichts): langsam, 8 Lebenspunkte, Hieb und Sturmangriff, stolpert an der Wand.
  Vor dem Kampf Sprechblasen (`texts.json` → `speech`): beim ersten Treffen „He actually did it!“, danach jeden Lauf ein anderer Spruch;
  dazu Sprüche bei Treffern, beim Stolpern und bei der Niederlage. Weitertippen mit Tippen/Enter/Schlag.
- **Der Magier:** Kutte, Maske, Kampfstab. Stabstoß (weit, blockbar), Fegeschlag, Schattenschritt (verschwindet, taucht am markierten
  Punkt hinter der Spielfigur auf und schlägt flach zu beiden Seiten). Ab halben Lebenspunkten wütend: kürzere Pausen und Ankündigungen.
- **Währung:** Gespeichert werden Shards (`save.shards`), angezeigt als ◆ Essenz und ◇ Shards (`game/currency.ts`). Teilepreise in Shards.
  Alte Knochen wurden 1 : 1 zu Shards.
- **Essenz-Tropfen:** Besiegte Gegner verlieren ihre Belohnung als Tropfen (groß = Essenz, klein = Shard). Nach kurzer Zeit zieht die Seele sie an;
  gutgeschrieben und gespeichert wird beim Einsammeln. Aus den Nähten der Gegner sickert ständig etwas Essenz (nur Schmuck).
- **Auswertung** (`scenes/summary.ts`): nach YOU DIED bzw. nach dem Magier. Zeigt jeden Kampf (besiegt/gefallen/–) und die Essenz pro Kampf.
- **Speicherstand v5:** `shards`, `runs` (Anzahl Läufe), `seen` (Erstbegegnungen: `vater`, `magier`, `essenz`).

**Außerdem:**
- **Todessequenz:** Die Seele steigt als blauer Geist auf, dann erscheint YOU DIED. Danach sinkt sie durch den Schacht und fährt in den neuen Körper.
- **Grafikstil:** einheitlich für Arena, Gruft, Figur und Gladiatoren.
- **Testmodus** im Startmenü: alle Teile frei, Start-Kampf wählbar, die alten 30 Schuss-Bosse als „Magie-Vorschau“, Debug-Panel 🛠.
- **Steuerung:** eigene Übersichtsseite, die Tastenbelegung am PC ist frei wählbar. Im Kampf gibt es ein Pause-Menü (Weiter, Steuerung, Lauf abbrechen, Hauptmenü), im Leichenhaufen einen Knopf „‹ Menü“.
- **Fehlende Fähigkeiten:** Im Kampf sind sie ausgegraut, beim Drücken erscheint ein Hinweis, welche Teile fehlen.
- **Handy:** Vollbild beim ersten Tippen, Hinweis „quer halten“, Touch-Knöpfe für Block, Dash und Sprung.

**Tests:** 50 Unit-Tests (`node --test`), 34 Browser-Tests (Playwright), CI-Workflow auf GitHub.

## Offen / als Nächstes
- **Phase 4 – Abgrund und Fortschritt:** begehbarer Hub mit Stufen, Mulchi, Leichengräber, Leichenhaus, Fähigkeits-Limit erhöhen.
  Bisher kann man Essenz nur für Teile im Leichenhaufen ausgeben.
- **Vom Nutzer zu bestätigen:** Name „Der Alte“ für den Vater; Magier gibt 2 Essenzen, die anderen Hauptgegner (auch Rekrut, Veteran, Champion) je 1 Essenz;
  „He actually did it!“ bleibt Englisch wie „YOU DIED“. Alles in `run.json`/`texts.json` schnell änderbar.
- **Wirtschaft:** Ein ganzer Lauf bringt 79 Shards (7,9 Essenz), Teile kosten 15–60 Shards. Gefühlt prüfen.
- **GitHub Pages:** Der Nutzer muss Pages einschalten (Settings → Pages → Source: GitHub Actions), und `main-ib86dw` muss nach `main`
  (Pull Request, nur auf Wunsch des Nutzers).
- **Offene Fragen** in `docs/ROADMAP.md`, Abschnitt 8 (u. a. Run-Länge, Belohnungen, Endkampf gegen den körperlosen Gott,
  Name „Soulstitch“ vs. „Soulstich“).
- **Balancing ungetestet von Menschen:** Ein Bot mit 0,25 s Reaktionszeit und 1 Herz schafft Rekrut und Veteran, nicht den Champion.
  Der Magier ist noch härter als der Champion (30 Lebenspunkte) – das ist Absicht für einen Endgegner, muss aber gespielt werden.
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
| Inhalte (Teile, Gegner, Run + Belohnung, Balance, Texte + Sprüche, Tasten) | `src/data/*.json` |
| Währung, Run, Auswertung | `src/game/currency.ts`, `run.ts`, `src/scenes/summary.ts` |
| Kampf, Spielfigur, Gladiator, Fähigkeiten | `src/game/fight.ts`, `player.ts`, `gladiator.ts`, `abilities.ts` |
| Körperwerte, Speicherstand | `src/game/stats.ts`, `save.ts`, `profile.ts` |
| Leichenhaufen, Titel/Hilfe, Tasten | `src/scenes/abyss.ts`, `title.ts`, `keys.ts` |
| Zeichnen | `src/render/` |
| Tests | `test/unit/`, `test/e2e/game.spec.ts` |
| Story-Quellen | `docs/sprachmemos/`, `docs/notizen/` |
