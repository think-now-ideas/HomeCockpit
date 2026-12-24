# Änderungen

## 0.7.0 – 24.12.2026
- **Kartenvorlagen gestalten** (Zahnrad): Jede Vorlage zeigt sich mit bis zu drei echten Geräten. Größe ziehen, Farbe, Zustand, Tasten und Symbol antippen, umbenennen, duplizieren, neu anlegen. HomeCockpit wählt die Geräte selbst; über „Gerät tauschen“ nimmst du andere. „Alle Einstellungen dieser Karte“ und die Textansicht gibt es auch hier. Eine Vorlage, die noch verwendet wird, lässt sich nicht löschen.
- **„Alle Räume“ und „Alle Etagen“:** Der erste Reiter zeigt den gemeinsamen Aufbau mit Beispielgeräten aus mehreren Räumen. Was du dort änderst, gilt überall. Bausteine lassen sich am Griff ziehen, auch in die andere Spalte. Weicht ein Raum ab, steht das am Baustein; „An die Vorlage angleichen“ nimmt das eigene Aussehen zurück.
- **Etagen und Räume** (Zahnrad): am Griff ordnen, mit dem Schalter aus dem Dashboard nehmen, Symbol und Adresse antippen. In Home Assistant wird dabei nichts geändert. Die bisherigen Textfelder stehen unter „Alle Felder als Text“.
- **Regel als Satz:** „Zeige alle Rollläden im Raum Wohnzimmer, aber nicht …“. Jedes Wort lässt sich antippen; die Auswahl zeigt, wie viele Geräte passen. Gilt für Räume, Regelseiten und automatische Bausteine auf eigenen Seiten. Die Textfelder bleiben über „Regel als Textfelder zeigen“ erreichbar.
- Neue Schlüssel im Bauplan: `areas_off` (ausgeschaltete Räume) und `icons` (eigene Symbole). Ohne sie sehen alle Seiten aus wie bisher.

## 0.6.0 – 24.12.2026
- **Regelseiten im Gestalten-Modus.** Seiten wie „Batterien“ oder „Heizung“ gestaltest du jetzt direkt auf der Seite: Karten antippen, ziehen, Größe und Farbe ändern, Bausteine ordnen, duplizieren und neue anlegen. Nach Räumen gruppierte Bausteine lassen sich je Raum einstellen.
- **Zahnrad: alle Einstellungen in der neuen Oberfläche.** Seiten und Reihenfolge, Etagen und Räume, Kartenvorlagen, Nicht zugeordnet, Aus Bestand übernehmen, Bauplan und letzte Sicherung. Rückgängig und Speichern gelten auch dort. Der bisherige Editor bleibt über das Zahnrad erreichbar.
- **„Anzeigen auf“:** Jede Karte, Gruppe und jeder Abschnitt lässt sich auf Handy, Tablet oder Computer und auf iPhone/iPad, Android oder andere Systeme beschränken. HomeCockpit erkennt das Gerät selbst. Stimmt die Geräteart nicht, stellst du sie über das Zahnrad je Browser fest ein.
- **Handy und Tablet mit gemeinsamen Bausteinen:** „Gestalten für“ Alle, Tablet oder Handy. Größe, Farbe, Name, Platz und Ausblenden dürfen je Gerät abweichen. Geräte, Regeln und neue Karten bleiben gemeinsam. „Ansehen als“ zeigt die Seite wie auf dem gewählten Gerät.
- **Werkzeug „Labels zuordnen“** (Zahnrad): viele Geräte suchen, auswählen und auf einmal mit Label oder Bereich versehen, auch mit neuen Labels. Vor dem Speichern steht da, was sich im Dashboard ändert. Das letzte Speichern lässt sich zurücknehmen.
- Verknüpfte Seiten zeigen im Gestalten-Modus ihre echten Karten; „Dort bearbeiten“ öffnet das Ursprungs-Dashboard im Bearbeiten-Modus.
- Karten, die gerade nichts anzeigen, erscheinen beim Gestalten mit ihrem Namen. Schilder an schmalen Karten verdecken den Namen nicht mehr.
- Behoben: Änderte sich in Home Assistant ein Gerät, Label oder Bereich, während du gestaltet hast, gingen ungespeicherte Änderungen verloren.
- Behoben: „Alle Einstellungen dieser Karte“ und Formulare verschwinden nicht mehr, wenn du die Seite über Rückgängig wechselst.

## 0.5.0 – 24.12.2026
- **„Gestalten“ jetzt auch für Räume und Etagen.** Der Knopf unten rechts erscheint auf jeder Raum- und Etagenseite; oben wechselst du zwischen „Eigene Seiten“, „Etagen“ und „Räume“.
  - Jede automatische Karte lässt sich antippen: Breite, Höhe, Farbe, Zustand, Symbol über dem Text, Regler, Name und Symbol. Dazu wählst du, wofür die Änderung gilt: **Nur diese, Alle hier oder Alle im Haus**. Betroffene Karten werden gestrichelt markiert.
  - Eigene Einstellungen tragen das Schild „eigen“ und bleiben erhalten, wenn du alle änderst. „Wieder automatisch gestalten“ nimmt sie zurück, „Aussehen dieser Karte für alle übernehmen“ verteilt sie.
  - Karten ziehen: eigene Reihenfolge je Baustein, auch in einen anderen Baustein. Ausblenden und wieder zeigen.
  - **Duplizieren**, „Kopieren nach …“ (jede Seite, auch Räume) und „+ Karte“ legen feste Karten nur für diesen Raum oder diese Etage an.
  - Überschrift antippen: Regel, Kartenart, Treffer, Reihenfolge, Spalte, Duplizieren und Entfernen des Bausteins; „+ Baustein“ legt einen neuen an.
  - Listen: Zeilen umbenennen, ordnen, ausblenden oder die ganze Liste in einzelne Kacheln umwandeln.
  - Etagen: Raumknöpfe ordnen (gilt als Raum-Reihenfolge), gestalten und ausblenden. Geschlossene Fenster und Türen erscheinen beim Gestalten blass mit „nur wenn offen“.
- Ohne neue Einstellungen sehen alle Seiten aus wie bisher. Seiten mit eigenen Regeln werden vorerst weiter im Editor-Tab eingestellt.
- Behoben: „Alle Einstellungen dieser Karte“ meldete „nicht verfügbar“, wenn auf der Seite noch keine Gruppe geladen war.
- Behoben: „Karte aus Dashboard als Vorlage …“ öffnete die Liste unsichtbar weit unten; jetzt springt die Ansicht dorthin und beginnt mit einem Dashboard, das Karten hat.

## 0.4.0 – 24.12.2026
- **Neu: „Gestalten“ – feste Seiten direkt auf der Seite bearbeiten.** Der runde Knopf „Gestalten“ unten rechts (nur für Admins) öffnet die Seite mit den echten Karten im echten Raster:
  - Karte antippen: Gerät, Breite, Höhe, Farbe, Name, Symbol, Zustand und „Beim Antippen“ stehen im dunklen Feld daneben, am Handy darunter. Mindestgrößen von Home Assistant werden beachtet. „Alle Einstellungen dieser Karte“ öffnet den Editor von Home Assistant bzw. der Karte im selben Feld.
  - Verschieben am Griff, auch in andere Abschnitte; Größe am Punkt unten rechts ziehen. Ohne Ziehen: „Früher“ und „Später“.
  - **Gruppen** (Stapel und Raster): öffnen, Karten darin bearbeiten, hinein- und herausziehen, Anordnung wechseln, auflösen, neu anlegen.
  - **Duplizieren** von Karten, Gruppen, Abschnitten und Seiten; „Kopieren nach …“ auf eine andere feste Seite.
  - Rückgängig und Wiederholen Schritt für Schritt; Verwerfen fragt nach.
  - Karten hinzufügen: häufige Arten, alle installierten Kartenarten oder aus einem anderen Dashboard.
  - Automatische Bausteine: Regel, Kartenart und Treffer direkt im Feld ändern; „Automatisch machen“ wie bisher.
  - Seiten anlegen, umbenennen, verschieben, entfernen; Seiten ohne Raster in ein Raster umwandeln.
- Der bisherige Editor-Tab bleibt vollständig erhalten (Zahnrad im Gestalten-Modus). Räume, Etagen und eigene Seiten werden vorerst weiter dort eingestellt.
- Neue Einstellung unter „Etagen & Raumknöpfe“: Knopf „Gestalten“ ausblenden (`design_button: false`)

## 0.3.13 – 15.11.2026
- Zwei Code-Kommentare nennen einen neutralen Beispielpfad (`/mein-dashboard`) statt eines echten Dashboard-Pfads. Keine Funktionsänderung.

## 0.3.12 – 15.11.2026
- Nicht zugeordnet: **Gerätedetails zählen nicht mehr** – Zählerstände (Energie), Strom, Spannung, Leistungsfaktor, Frequenz, Datenrate, Signal, Zeitstempel, Akkustand, Verbindungs-/Eingangszustände sowie Einstellungen (number, select) und Neustart-Tasten. Die Anzahl steht unten. `count_details: true` zählt sie wieder. Verwaiste Einträge bleiben trotzdem in der Aufräumliste.
- Editor: **„+ Raum-Baustein anlegen“** direkt in jeder Gruppe „kein Baustein passt“ (z. B. Bewässerung, Kamera, Rauchmelder) – danach unter Raum anpassbar
- Editor: Bereiche ohne Etage (z. B. ein „geparkt“-Bereich) lassen sich als Ganzes ignorieren

## 0.3.11 – 15.11.2026
- Nicht zugeordnet (Editor): Gruppen sind eingeklappt (nur Überschrift mit Anzahl, antippen zum Aufklappen)
- Neu: „Liste herunterladen“ – alle fehlenden und ignorierten Entitäten als CSV (Grund, Domäne, Geräteklasse, Integration, Bereich, Zustand)
- Entitäten der Integration Home Rhythm zählen nicht mehr als „nicht zugeordnet“ – Home Rhythm zeigt sie in seinen Karten

## 0.3.10 – 15.11.2026
- **Nicht zugeordnet aufgeräumt:**
  - System-Entitäten (Personen, Automationen, Skripte, Szenen, Timer, TTS, Updates, Geräte-Tracker …) zählen nicht mehr mit; die Seite nennt nur ihre Anzahl.
  - Neue Gruppe **„verwaist“** ganz oben: nicht verfügbar oder unbekannt und ohne Bereich – meist Reste, die man in HA löschen kann.
  - **Ganze Gruppen ignorieren** im Editor (Werkzeuge › Nicht zugeordnet): Integration oder Domäne mit einem Klick (die häufigsten werden vorgeschlagen), dazu Stichwörter. Wieder zählen mit „×“. Gespeichert als `ignore: [{ integration: unifi }, …]`; Bausteine sind davon nicht betroffen.
- **Raumknöpfe ohne Heizung/Temperatur** sind jetzt schmale Kacheln wie die anderen statt großer Schaltflächen.
- **Verlauf in Home-Rhythm-Räumen:** Ist dort kein Raumfühler eingestellt, nimmt der Verlauf nie den eingebauten Fühler eines Thermostats (auch nicht von noch nicht gesteuerten), sondern einen eigenen Raumfühler.

## 0.3.9 – 15.11.2026
- **Home Rhythm (ab 0.9.13):** Räume, die Home Rhythm kennt, bekommen
  - auf der Etagenseite den Raumknopf von Home Rhythm (Symbol → Bedien-Fenster, übrige Fläche → Raumseite),
  - auf der Raumseite rechts oben die Home-Rhythm-Karte (Format „tablet“) statt der Thermostate; Thermostate und alles an deren Geräten (z. B. der Fühler im Thermostat) gehören zu dieser Karte,
  - als Verlauf den Raumfühler, den Home Rhythm verwendet – auch wenn er in einem anderen Bereich hängt.
  - Abschaltbar im Editor unter „Etagen & Raumknöpfe“ (`home_rhythm: false`); ein fest eingestellter `room_lead` hat beim Raumknopf Vorrang. Ohne Home Rhythm bleibt alles wie bisher.
- **„Nicht zugeordnet“ erreichbar:** Dashboards ohne Reiter bekommen unten auf der Startseite den Verweis „Nicht zugeordnet (N)“ – nur für Admins und nur, wenn etwas fehlt.
- **Namen kürzen:** Trennzeichen nach dem Bereichsnamen fallen mit weg („Küche-Backofen-Mini“ → „Backofen-Mini“); gekürzt wird nur ein ganzes Wort („Bad“ kürzt „Badewanne“ nicht mehr).
- **Raumknopf ohne Home Rhythm:** Temperaturen von Messgeräten (Zähler, Zwischenstecker) zählen nicht mehr als Raumtemperatur.
- Home-Rhythm-Baustein nutzt `area:` statt einer erratenen Raum-ID (`home_rhythm_rooms` gilt weiter, falls gesetzt).

## 0.3.8 – 15.11.2026
- Neues Logo: im Editor-Kopf (Schrift passt sich hellem und dunklem Design an), in der README und als Dateien im Ordner `brand/`

## 0.3.7 – 15.11.2026
- Hinweistext zu fest übernommenen Seiten: LineGuard heißt jetzt HomeLines

## 0.3.6 – 08.11.2026
- Verknüpfte Seiten: „Unterseite“ ausschalten wirkt jetzt (vorher galt weiter die Einstellung der Quellseite)

## 0.3.5 – 08.11.2026
- Vorschau: Pop-up-Karten (Bubble Card pop-up u. ä.) nur als Platzhalter – sie haben den ganzen Editor ausgeblendet

## 0.3.4 – 08.11.2026
- Verknüpfte Seiten: Fehler werden angezeigt statt leerer Seite; „Verknüpfung prüfen“ im Editor (Dashboard, Seite, Karten, geladene Kartentypen)
- Abschnittsbreite (column_span) wird an die Spaltenzahl der Seite angepasst

## 0.3.3 – 08.11.2026
- Symbol-Auswahl mit Vorschau (HA-Symbolsuche, wenn verfügbar; sonst Liste häufiger Symbole)
- Verknüpfte Seiten: eine Seite aus einem anderen Dashboard live einbinden (z. B. LineGuard „Internet“) – gepflegt wird sie dort
- „In feste Seite umwandeln“ macht aus einer verknüpften Seite eine bearbeitbare Kopie

## 0.3.2 – 08.11.2026
- Bestand übernehmen: „Nur fehlende Seiten ergänzen“ – bearbeitete feste Seiten bleiben erhalten
- Menüseiten (z. B. „weiteres“) werden nicht mehr fälschlich als Etage erkannt
- Pfad-Zuordnungen auf Seiten, die jetzt feste Seiten sind, werden entfernt
- Räume auf Etagen, die nicht im Dashboard sind (z. B. Außenbereich), werden als feste Seite übernommen statt weggelassen

## 0.3.1 – 08.11.2026
- Öffnen einer Karte im HA-Karteneditor zählt nicht mehr als „ungespeicherte Änderung“
- Releases werden automatisch angelegt, sobald eine neue Version auf GitHub liegt

## 0.3.0 – 08.11.2026
- Feste Seiten im Editor bearbeitbar: jede Seite in der Gliederung, Karten verschieben (auch zwischen Abschnitten), duplizieren, löschen, Abschnitte anlegen/löschen, Titel/Pfad/Symbol ändern
- Karte bearbeiten: grafischer Karteneditor von Home Assistant (wenn verfügbar), sonst als Text (JSON)
- „+ Karte“: leere Kachel oder Karte aus einem anderen Dashboard einfügen
- „Automatisch machen“: feste Karte wird zur Vorlage + Regel mitten in der festen Seite (`custom:home-cockpit-block`)
- Versionsprüfung: Hinweis, wenn der Browser eine ältere Datei geladen hat als auf dem HA-Server liegt
- ab jetzt Versionen als GitHub-Releases

## 0.2.3
- Etagen auch über Abkürzungen (EG/OG/DG/KG), Aliase und Raumknöpfe erkennen; tote Knöpfe in „Nicht zugeordnet“

## 0.2.2
- Bauplan kopieren ohne HTTPS, Download als Datei

## 0.2.1
- erste HACS-Fassung: Strategie + Editor-Tab, Anmeldung im Dialog „Dashboard hinzufügen“
