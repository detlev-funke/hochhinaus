# Hochhinaus

Ein Hochhaus-Aufbauspiel für den Browser. Du baust und verwaltest ein Haus am Hafen für Vögel, die zu faul zum Fliegen sind: Nester und Kontore vermieten, Aufzüge planen, Lokale einrichten, Tiefgaragen graben. Ziel ist das Leuchtfeuer auf dem Dach.

Eigenständiges Spiel in der Tradition der Hochhaus-Simulationen der 90er, mit eigenen Regeln, Figuren und Grafiken.

## Spielen

`index.html` im Browser öffnen. Keine Installation, kein Build. Der Spielstand wird jeden Spieltag im Browser gesichert.

| Eingabe | Wirkung |
| --- | --- |
| Erstes Bauteil drücken und ziehen | an die richtige Stelle schieben, Loslassen setzt es |
| Danach ziehen | ganze Reihe oder Treppenhaus bauen, auch vom gesetzten Bauteil aus |
| Aufzug senkrecht ziehen | Schacht bauen |
| Auf gesperrtem Platz gedrückt halten und ziehen | Bauteil an einen freien Platz schieben |
| Bei einer Reihe mit dem Finger weit nach oben oder unten ziehen | abbrechen; folgt das Bauteil dem Finger, stattdessen auf Baumenü oder Kopfzeile ziehen |
| Ziehen ohne Werkzeug, Mausrad, zwei Finger | bewegen, zoomen |
| Aufzug anklicken, an den Griffen ziehen | Schacht verlängern |
| Raum oder Treppe anklicken und ziehen | gegen Gebühr verschieben, Mieter ziehen mit |
| Leertaste, 1, 2, 3 | Pause, Tempo |
| X, Strg+Z | Abriss, Rückgängig |
| F, R | Finanzen, Problem melden |

## Problem melden

Der Knopf „Melden“ ist immer sichtbar. Das Spiel hält laufend die letzten 30 Sekunden als Video im Arbeitsspeicher; ein Klick hält das Spiel an und öffnet das Formular mit dem fertigen Video. Mitgeschickt werden auf Wunsch auch der Spielstand (vom Beginn der Aufnahme und vom Zeitpunkt der Meldung), die letzten Aktionen und technische Angaben. Vorher verlässt nichts den Browser.

Wohin der Bericht geht:

- **Mit GitHub-Schlüssel:** als Issue in dieses Repo, Dateien im Zweig `berichte`. Den Schlüssel trägt man einmal im Formular ein (Fine-grained Token nur für dieses Repo, Schreibrecht auf Issues und Contents). Er liegt nur im eigenen Browser.
- **Sonst, ganz ohne Konto:** über das Teilen-Menü des Geräts (WhatsApp, Mail und so weiter). Wo es das nicht gibt, werden die Dateien zum Weitergeben gespeichert. Wer ein GitHub-Konto hat, kann danach ein vorausgefülltes Issue öffnen.

Zum Nachstellen: Menü, „Spielstand laden“, `spielstand.txt` aus dem Bericht wählen. Das Spiel startet 30 Sekunden vor der Meldung.

Browser ohne WebCodecs liefern statt des Videos einen Bilderbogen. Fenster und Dialoge sind im Video nicht zu sehen, stehen aber in der Statuszeile und im Aktionsprotokoll.

## Aufbau

| Datei | Inhalt |
| --- | --- |
| `js/daten.js` | Preise, Ränge, Räume, Küchen: alles zum Balancieren |
| `js/sim.js` | Simulation ohne Browserbezug, Spielstand ist reines JSON |
| `js/zeichnen.js` | gesamte Grafik, im Code gezeichnet |
| `js/aufnahme.js` | rollierende Aufnahme und WebM-Schreiber |
| `js/berichte.js` | Versand der Problemberichte |
| `js/klang.js` | Geräusche und Musik, live erzeugt |
| `js/ui.js` | Bedienung und Hauptschleife |

Tests: `npm test` (Simulation, eine Sekunde) und `npm run test:browser` (kompletter Durchlauf, braucht Playwright, knapp eine Minute).
