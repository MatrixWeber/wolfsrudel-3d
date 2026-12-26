# Wolfsrudel 3D

Interaktive 3D-Lernsimulation eines Wolfsrudels (Three.js, Vite, ohne Framework) für Jugendliche und Erwachsene. Kernaussage: Ein Rudel hat keinen Alphawolf, es ist eine Familie. Live: https://alexander-weber.com/wolfsrudel-3d/

Dateiübersicht, Bedienung und bekannte Grenzen: `README.de.md`. Schwesterprojekt mit gleichem Aufbau: `bienenstaat-3d`.

## Maßstäbe

- **Biologisch richtig:** Jede Vereinfachung steht in der App unter „Was hier vereinfacht ist“ (`index.html`).
- **Ein Wolf, eine Wahrheit:** `modell.js` entscheidet, wer lebt, stirbt oder abwandert. `verhalten.js` zeigt genau diese Wölfe.
- Der Build ist eine einzige HTML-Datei, die ohne Server und Internet läuft. Also keine nachgeladenen Dateien.
- Code, Kommentare und Commits sind deutsch. Vor dem Benennen neuer Dinge die Begriffe in `GLOSSARY.md` nachschlagen.

## Texte und Sprachen

- Englisch ist Standard. Der deutsche Satz im Code ist der Schlüssel, `src/texte.js` enthält dazu Englisch, Spanisch und Russisch in dieser Reihenfolge. Wer einen deutschen Satz ändert, ändert auch den Schlüssel und alle drei Übersetzungen.
- Modell, Verhalten und Kapitel liefern einen deutschen Satz oder ein Paar `[satz, werte]`. Übersetzt wird erst beim Anzeigen: in `main.js` über `setze(element, satz, werte)`, damit der Text beim Sprachwechsel mitgeht. `t()` nur dort, wo `uebersetzeSeite()` ohnehin neu zeichnet.
- `[er|sie]` in einem Satz richtet sich nach `werte.geschlecht`. Russische Sätze so bauen, dass eingesetzte Namen im Nominativ stehen. Neue Wolfsnamen brauchen einen Eintrag in `NAMEN_RU`.
- `README.md` (Englisch) und `README.de.md` gemeinsam ändern.

## Prüfen

- `npm test` und `npm run build`. Die Tests finden auch fehlende Übersetzungen.
- Änderungen an der Oberfläche im Browser ansehen: alle vier Sprachen, Breiten von 1920 bis 390 px.
- Änderungen an der Optik bei Tag, Dämmerung, Nacht, im Winter, im Herbst und in der Höhle ansehen und die Bildrate vergleichen. `szene.stufe` 0 heißt volle Qualität.
- Nur mit `npm run dev` gibt es in der Konsole `szene`, `hole()` (Rudel, Leben, Kapitel) und `zeigeKapitel(0)` bis `zeigeKapitel(7)`.
- Sieht die App sichtbar anders aus, die Bilder in `docs/bilder/` neu aufnehmen (1440×810, Englisch).

## Veröffentlichen

Jeder Push auf `master` geht nach grünen Tests direkt live (`.github/workflows/pages.yml`). Das Repo ist öffentlich. Commits laufen unter `Alexander Weber <software@alexander-weber.com>`.

## Offen

- Die Übersetzungen hat noch kein Muttersprachler gegengelesen.
- Das künstliche Heulen hat noch niemand auf Klang geprüft.
- Am Höhleneingang ist aus flachem Winkel eine haarfeine helle Linie zu sehen.
