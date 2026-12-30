# Wolfsrudel 3D

[English](README.md) · **Deutsch**

Ein Rudel hat keinen Alphawolf, es ist eine Familie. Diese interaktive 3D-Simulation zeigt im Browser, wie Mutter, Vater, Jährlinge und Welpen in einem Kiefernwald der Lausitz zusammenleben. Für Jugendliche und Erwachsene.

**[Im Browser ausprobieren](https://alexander-weber.com/wolfsrudel-3d/)**, ohne Installation. Auf Englisch, Deutsch, Spanisch und Russisch, umschaltbar oben rechts.

![Wolfsfamilie auf einer Lichtung im Kiefernwald](docs/bilder/uebersicht.jpg)

## Was es zu entdecken gibt

- **Stammbaum:** Wer mit wem verwandt ist. Ein Klick auf einen Wolf zeigt, wer er ist und was er gerade tut, und die Kamera folgt ihm.
- **Runas Leben:** acht Kapitel von der Geburt bis zum eigenen Rudel, rund vier Minuten.
- **Fünf Gesten:** begrüßen, zum Spiel auffordern, drohen, beschwichtigen, markieren.
- **Jagd und Heulen:** Die meisten Jagden enden ohne Beute, auch hier.
- **Das ganze Jahr:** Winter, Paarungszeit, Geburt, Sommerplatz, Herbst, dazu Tag, Dämmerung und Nacht.
- **Ereignisse:** weniger Wild, fremde Wölfe, Räude, Straße mit Grünbrücke, Schafherde mit Herdenschutz, Tod eines Elternteils.
- **Mensch und Wolf:** kurze Hintergrundtexte.

| Runas erster Winter | Partnersuche |
| --- | --- |
| ![Wölfe laufen hintereinander durch den Schnee](docs/bilder/winter.jpg) | ![Runa heult im Mondlicht](docs/bilder/nacht.jpg) |

## Starten

Nötig sind Node.js 22.12 oder neuer und ein Browser mit WebGL.

```sh
git clone https://github.com/MatrixWeber/wolfsrudel-3d.git
cd wolfsrudel-3d
npm install
npm run dev
```

Dann http://127.0.0.1:8103 öffnen.

`npm run build` erzeugt `dist/index.html`. Diese eine Datei läuft per Doppelklick, ohne Server und ohne Internet. `npm test` startet die Tests.

## Bedienung

| Eingabe | Wirkung |
| --- | --- |
| Ziehen, Mausrad | drehen, zoomen |
| Touch: ein Finger, zwei Finger | drehen, zoomen |
| Pfeiltasten | durchs Revier bewegen |
| Klick auf einen Wolf | auswählen und folgen |
| Esc | Folgen, Jagd, Geste oder Kapitel beenden |

## Aufbau

| Datei | Inhalt |
| --- | --- |
| `src/modell.js` | Rudelmodell: Alter, Würfe, Abwandern, Ereignisse |
| `src/verhalten.js`, `src/leben.js` | Alltag, Gesten, Jagd, Heulen; Runas Kapitel |
| `src/gelaende.js` | Lage von Höhle, Bach, Straße und Bäumen |
| `src/koerperbau.js`, `src/figur.js` | Körper, Fell und Bewegung der Tiere |
| `src/landschaft.js`, `src/szene.js` | Darstellung mit Three.js, Kamera |
| `src/klang.js` | Heulen, im Browser erzeugt |
| `src/main.js`, `src/style.css` | Oberfläche und Hauptschleife |
| `src/texte.js`, `src/sprache.js` | Übersetzungen und Sprachwahl |

Die Begriffe stehen im [Glossar](GLOSSARY.md).

## Grenzen

- Ein Lernmodell, keine Vorhersage. Sterblichkeit und Jagderfolg sind grobe Richtwerte.
- Das Revier ist stark verkleinert. Echte Rudel nutzen oft 200 bis 300 Quadratkilometer.
- Ein Tag dauert zwei Sekunden. Tag und Nacht wechseln deshalb nicht von selbst, sondern per Knopf.
- Auf Handys läuft die App, der Stammbaum fehlt dort aber.
- Bei niedriger Bildrate senkt die App selbst Auflösung, Fell, Gras und Schatten.

## Lizenz

[MIT](LICENSE). Three.js steht ebenfalls unter MIT. Die Schriften Vollkorn, Atkinson Hyperlegible und Nunito stehen unter der SIL Open Font License 1.1.
