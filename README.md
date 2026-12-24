<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/dark_logo.png">
    <img src="brand/logo.png" alt="HomeCockpit" width="420">
  </picture>
</p>

# HomeCockpit

Dashboard-Strategie für Home Assistant: baut Dashboards **nach Regeln** (Etagen, Bereiche, Labels, Geräteklassen) – mit einem **grafischen Editor** statt YAML.

- **Etage → Raumknöpfe → Raumseite**, automatisch aus den Bereichen und Etagen in Home Assistant
- **Bausteine**: „diese Karte, mit dieser Konfiguration, für alle Geräte mit Klasse / Label / Stichwort / Bereich“
- **Kartenvorlagen** aus vorhandenen Karten (auch Mushroom, button-card …): Gerät wird zu `{entity}`, Name zu `{name}`
- **Feste Seiten** bleiben erhalten (Startseite mit Uhr, Kamera …) – „Aus Bestand übernehmen“ liest ein bestehendes Dashboard ein
- **Warum ist diese Karte hier?**, Ausnahmen per Haken, **Nicht zugeordnet** mit Grund
- **Gestalten**: Seiten direkt auf der Seite bearbeiten – Karten ziehen, Größe ändern, Farbe und Symbol wählen, duplizieren, rückgängig. Mit den echten Karten, auch am Handy. Feste Seiten ab 0.4.0, **Räume und Etagen ab 0.5.0, Regelseiten ab 0.6.0, Kartenvorlagen und „Alle Räume“ ab 0.7.0**: jede Änderung gilt nur für diese Karte, für alle hier oder für alle im Haus
- **Regel als Satz** (ab 0.7.0): „Zeige alle Rollläden im Raum Wohnzimmer, aber nicht …“ – jedes Wort antippen, mit Trefferzahl
- **Etagen und Räume** (ab 0.7.0): ziehen, ein- und ausschalten, Symbol und Adresse wählen
- **Handy, Tablet, iOS, Android** (ab 0.6.0): Karten nur auf bestimmten Geräten zeigen, Aussehen und Reihenfolge je Geräteart – bei gemeinsamen Bausteinen
- **Labels zuordnen** (ab 0.6.0): vielen Geräten auf einmal Label und Bereich geben, mit Vorschau der Wirkung
- **Feste Seiten bearbeiten**: Karten verschieben, duplizieren, bearbeiten, aus anderen Dashboards einfügen – oder mit **„Automatisch machen“** in eine Regel verwandeln
- Editor-Tab **„HomeCockpit“** nur für Admins, Speichern mit Rückgängig, Hinweis bei veralteter Datei im Browser-Cache
- Optional mit [HomeRhythm](https://github.com/think-now-ideas/HomeRhythm) (ab 0.9.13): Räume, die Home Rhythm kennt, bekommen dessen Raumknopf und Raumkarte, der Verlauf zeigt den Raumfühler. Ohne Home Rhythm gibt es Thermostat-Karten.

> Status: **frühe Testversion (0.7.x)**. Bitte zuerst in einem neuen Test-Dashboard ausprobieren.

![Gestalten: feste Seite mit Einstellungsfeld](docs/gestalten.png)

![Gestalten: Raumseite, Änderung für alle Rollläden im Raum](docs/gestalten-raum.png)

![Kartenvorlage gestalten, gezeigt an drei echten Geräten](docs/gestalten-vorlage.png)

![Gestalten für das Handy: eigene Größe bei gemeinsamen Bausteinen](docs/gestalten-handy.png)

## Installation (HACS)
1. HACS → ⋮ → **Benutzerdefinierte Repositories** → `https://github.com/think-now-ideas/HomeCockpit`, Typ **Dashboard** → Hinzufügen.
2. **HomeCockpit** suchen → **Herunterladen** → Browser neu laden.
3. Einstellungen → Dashboards → **Dashboard hinzufügen** → unter „Community-Dashboards“ **HomeCockpit** wählen.
4. Dashboard öffnen → Tab **HomeCockpit** → z. B. **Aus Bestand übernehmen**.

Ohne den Dialog (HA vor 2026.5): neues leeres Dashboard → ✏️ → ⋮ → Raw-Konfigurationseditor:
```yaml
strategy:
  type: custom:home-cockpit
```

## Updates
Neue Versionen erscheinen in HACS als Update (z. B. „0.3.0 → 0.3.1“). Danach Seite neu laden. Zeigt der Editor oben einen Hinweis „Auf deinem HA liegt Version …“, hat der Browser/die App noch die alte Datei: HA-App → Einstellungen → Companion App → Fehlerbehebung → Frontend-Cache zurücksetzen.

## Wichtig
- Im erzeugten Dashboard **nicht** „Kontrolle übernehmen“ wählen – das friert alles als YAML ein. Änderungen über „Gestalten“ oder im Tab HomeCockpit.
- Strategien werden beim Öffnen berechnet; neue Geräte erscheinen automatisch, sobald Bereich/Label stimmen.

## Datenschutz
Die Datei liest nur, was das Home-Assistant-Frontend ohnehin hat (Entitäten, Geräte, Bereiche, Etagen, Labels, Dashboards, ggf. die Raumliste von Home Rhythm). Sie lädt nichts aus dem Internet und sendet nichts nach außen. Die Geräteart (Handy, Tablet, iOS, Android) erkennt sie im Browser selbst; auch das verlässt das Gerät nicht. Labels und Bereiche ändert sie in Home Assistant nur über „Labels zuordnen“ und erst auf Knopfdruck. Gespeichert wird nur in der Konfiguration des eigenen Dashboards (und eine Sicherung für „Rückgängig“ im Browser).

## Konzept
Siehe [docs/KONZEPT.md](docs/KONZEPT.md).
