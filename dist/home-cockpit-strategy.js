/*
 * HomeCockpit – Dashboard-Strategie für Home Assistant
 * ====================================================
 * Version 0.7.0 · Stand 24.12.2026
 *
 * Neu in 0.7: Kartenvorlagen, Etagen und Räume und Regeln ohne Textfelder; Ansicht „Alle Räume“ / „Alle Etagen“.
 *   `areas_off: [Bereich]` = Raum nicht im Dashboard, `icons: { Name: "mdi:…" }` = eigenes Symbol für Etage oder Raum.
 *
 * Neu in 0.6: Regelseiten (`pages`) im Gestalten-Modus und alle Einstellungen hinter dem Zahnrad.
 *   Je Karte: `hc_only: { device: [phone, tablet, pc], system: [ios, android, other] }` = nur dort zeigen,
 *   `hc_device: { phone: { … } }` = Abweichungen je Geräteart; an Bausteinen `by_device: { phone: { … } }`.
 *   Die Schlüssel gehören nur HomeCockpit und werden entfernt, bevor Home Assistant die Karte bekommt.
 *   Feste Karten auf Regelseiten ohne Raum-Gruppen stehen in `extra: { "*": […] }`.
 *
 * Neu in 0.5: Räume und Etagen im Gestalten-Modus. Aussehen je Baustein in drei Stufen, die sich ergänzen:
 *   card_options (überall) → by_area: { Bereich: … } (nur dort) → by_entity: { Gerät: … } (nur dieses).
 *   Dazu je Baustein: order (Reihenfolge), include (hierher geholt), hide (belegt, aber nicht gezeigt),
 *   extra: { Bereich: [{ id, after, card }] } (feste Karten). Etagenseiten: floor_rooms, floor_open.
 *
 * Neu in 0.4: „Gestalten“ – feste Seiten direkt auf der Seite bearbeiten (ziehen, Größe, Farbe, Gruppen,
 * duplizieren, rückgängig) mit den echten Karten im echten Raster. Knopf auf der Seite nur für Admins,
 * abschaltbar mit `design_button: false`.
 *
 * Neu in 0.3.9: Home Rhythm (ab 0.9.13) – Räume, die Home Rhythm kennt, bekommen dessen Raumknopf
 * (`layout: knopf`) und rechts die Raumkarte (`layout: tablet`) mit dem Verlauf des Raumfühlers.
 * Abschalten mit `home_rhythm: false`. „Nicht zugeordnet“ ohne Reiter über einen Verweis auf der Startseite.
 *
 * Neu in 0.3: feste Seiten im Editor bearbeitbar (Karten verschieben, bearbeiten, hinzufügen),
 * „Automatisch machen“ (Baustein mitten in einer festen Seite: `custom:home-cockpit-block`),
 * Versionsprüfung gegen die Datei auf dem HA-Server.
 *
 * Neu in 0.2: Editor-Ansicht „⚙ HomeCockpit“ (nur Admins), eigene Seiten (`pages`),
 * Kartenvorlagen (`templates`, Platzhalter {entity} {name} {area} {entities}),
 * Ausnahmen je Baustein (`exclude`).
 *
 * Grundmuster (abgeleitet aus dem bestehenden Tablet-Dashboard):
 *
 *   Handseiten (views_before)        → unverändert übernommen, z. B. „Home“ mit Uhr, Wetter, Kamera
 *   Etage  (Unterseite, generiert)   → je Bereich ein Raumknopf (Kachel mit Heizung/Temperatur)
 *   Raum   (Unterseite, generiert)   → links Geräte, rechts Klima – aus „Bausteinen“
 *   Handseiten (views_after)         → unverändert übernommen, z. B. „DSL“, „Heizung“, „Garten“
 *   Nicht zugeordnet (generiert)     → was nirgends erscheint, mit Grund
 *
 * Regeln, die das Verhalten bestimmen:
 *   - Ein Baustein = Filter (any = ODER-Gruppen, darin UND; not = Ausschlüsse) + Kartenart.
 *   - Der ERSTE passende Baustein „bekommt“ die Entität (keine doppelten Karten).
 *     Ausnahme: `shared: true` – der Baustein zeigt auch schon vergebene Entitäten (z. B. Verlauf).
 *   - Bereiche, Etagen und Labels dürfen als NAME oder ID angegeben werden.
 *   - Gibt es eine Handseite mit demselben Pfad wie ein Raum, wird keine Raumseite erzeugt;
 *     der Raumknopf führt dann auf die Handseite (z. B. „Garten“ bleibt handgemacht).
 *   - Entitäten auf Handseiten gelten als „zugeordnet“ und erscheinen nicht unter „Nicht zugeordnet“.
 *
 * WICHTIG – Strategien sind NICHT live: Die Karten werden beim Öffnen der Ansicht berechnet.
 * Darum gibt es keinen Filter auf Zustände. Für „nur zeigen, wenn offen“ gibt es `visible_state`,
 * das in die HA-eigene, live ausgewertete `visibility`-Bedingung übersetzt wird.
 *
 * Datenschutz/Sicherheit: Die Strategie liest nur, was das Frontend ohnehin hat
 * (hass.entities, hass.devices, hass.areas, hass.floors, hass.states) plus die Label-Liste
 * und ggf. die Raumliste von Home Rhythm per Websocket. Sie schreibt nichts, lädt nichts nach und sendet nichts nach außen.
 */

const VERSION = "0.7.0";
const LOGO = `<svg class="hclogo" aria-label="HomeCockpit" role="img" xmlns="http://www.w3.org/2000/svg" viewBox="10 20 2790 700"><path fill="#00baba" d="M777.09,701.32l-4.58-320.59,159.85,2.4L476.11,27.59,19.86,383.13l131.46,3.42,5.88,315.74L777.09,701.32ZM469.2,409.08h-92.66v-92.66h92.66V409.08ZM469.2,302.61h-92.66v-92.64h92.66V302.61ZM575.67,409.08h-92.65v-92.66h92.65V409.08ZM575.67,302.61h-92.65v-92.64h92.65V302.61Z"/><g fill="#fff" fill-rule="evenodd"><path d="M652.63,653.71h-352.49c-2.67,0-4.83-2.16-4.83-4.83v-186.81c0-2.67,2.16-4.83,4.83-4.83h352.49c2.67,0,4.83,2.16,4.83,4.83v186.81C657.46,651.55,655.3,653.71,652.63,653.71H652.63ZM304.97,644.04h342.83v-177.14h-342.83V644.04Z"/><path d="M447.04,536.29h-99.64c-2.67,0-4.83-2.16-4.83-4.83,0-30.14,24.52-54.66,54.65-54.66s54.66,24.52,54.66,54.66C451.88,534.13,449.71,536.29,447.04,536.29H447.04ZM352.5,526.62h89.45c-2.42-22.54-21.55-40.15-44.72-40.15C374.05,486.47,354.91,504.08,352.5,526.62Z"/><path d="M397.22,500.29c-2.67,0-4.83-2.16-4.83-4.83v-13.82c0-2.67,2.16-4.84,4.83-4.84s4.84,2.17,4.84,4.84v13.82C402.06,498.13,399.89,500.29,397.22,500.29Z"/><path d="M422.68,510.84c-1.24,0-2.48-.47-3.42-1.42-1.89-1.89-1.89-4.95,0-6.83l9.77-9.78c1.89-1.89,4.95-1.89,6.84,0,1.88,1.89,1.88,4.95,0,6.84l-9.78,9.77C425.15,510.37,423.91,510.84,422.68,510.84Z"/><path d="M371.77,510.84c-1.24,0-2.47-.47-3.42-1.42l-9.77-9.77c-1.89-1.89-1.89-4.95,0-6.84,1.89-1.89,4.95-1.89,6.83,0l9.78,9.78c1.89,1.88,1.89,4.94,0,6.83C374.24,510.36,373.01,510.84,371.77,510.84Z"/><path d="M390.22,536.29c-1.24,0-2.48-.47-3.42-1.42-1.89-1.88-1.89-4.94,0-6.83l14.01-14.02c1.89-1.88,4.95-1.88,6.84,0,1.89,1.89,1.89,4.95,0,6.84l-14.02,14.01C392.69,535.82,391.45,536.29,390.22,536.29Z"/><path d="M605.36,536.29h-99.63c-2.67,0-4.84-2.16-4.84-4.83,0-30.14,24.52-54.66,54.66-54.66s54.65,24.52,54.65,54.66C610.2,534.13,608.03,536.29,605.36,536.29H605.36ZM510.82,526.62h89.45c-2.42-22.54-21.55-40.15-44.73-40.15C532.37,486.47,513.24,504.08,510.82,526.62Z"/><path d="M555.55,500.29c-2.67,0-4.84-2.16-4.84-4.83v-13.82c0-2.67,2.17-4.84,4.84-4.84s4.83,2.17,4.83,4.84v13.82C560.38,498.13,558.21,500.29,555.55,500.29Z"/><path d="M581,510.84c-1.24,0-2.47-.47-3.42-1.42-1.88-1.89-1.88-4.95,0-6.83l9.78-9.78c1.88-1.89,4.94-1.89,6.83,0s1.89,4.95,0,6.84l-9.77,9.77C583.47,510.37,582.23,510.84,581,510.84Z"/><path d="M530.09,510.84c-1.24,0-2.47-.47-3.42-1.42l-9.77-9.77c-1.89-1.89-1.89-4.95,0-6.84,1.89-1.89,4.95-1.89,6.83,0l9.78,9.78c1.89,1.88,1.89,4.94,0,6.83C532.57,510.36,531.33,510.84,530.09,510.84Z"/><path d="M562.55,536.29c-1.23,0-2.47-.47-3.41-1.42l-14.02-14.01c-1.89-1.89-1.89-4.95,0-6.84,1.89-1.88,4.95-1.88,6.83,0l14.02,14.02c1.89,1.89,1.89,4.95,0,6.83C565.03,535.82,563.79,536.29,562.55,536.29Z"/><path d="M363.75,634.14c-2.67,0-4.84-2.16-4.84-4.83v-20.8c0-2.66,2.17-4.83,4.84-4.83s4.83,2.17,4.83,4.83v20.8C368.58,631.98,366.41,634.14,363.75,634.14H363.75ZM363.75,580.67c-2.67,0-4.84-2.17-4.84-4.84v-20.79c0-2.67,2.17-4.83,4.84-4.83s4.83,2.16,4.83,4.83v20.79C368.58,578.5,366.41,580.67,363.75,580.67Z"/><path d="M363.75,613.35c-11.68,0-21.18-9.5-21.18-21.18s9.5-21.17,21.18-21.17,21.17,9.5,21.17,21.17S375.42,613.35,363.75,613.35H363.75ZM363.75,580.67c-6.35,0-11.51,5.16-11.51,11.5s5.16,11.51,11.51,11.51,11.5-5.16,11.5-11.51S370.09,580.67,363.75,580.67Z"/><path d="M413.64,634.14c-2.67,0-4.83-2.16-4.83-4.83v-20.8c0-2.66,2.16-4.83,4.83-4.83s4.83,2.17,4.83,4.83v20.8C418.47,631.98,416.31,634.14,413.64,634.14H413.64ZM413.64,580.67c-2.67,0-4.83-2.17-4.83-4.84v-20.79c0-2.67,2.16-4.83,4.83-4.83s4.83,2.16,4.83,4.83v20.79C418.47,578.5,416.31,580.67,413.64,580.67Z"/><path d="M413.64,613.35c-11.67,0-21.17-9.5-21.17-21.18s9.5-21.17,21.17-21.17,21.17,9.5,21.17,21.17S425.31,613.35,413.64,613.35H413.64ZM413.64,580.67c-6.35,0-11.51,5.16-11.51,11.5s5.16,11.51,11.51,11.51,11.51-5.16,11.51-11.51S419.98,580.67,413.64,580.67Z"/><path d="M546.18,583.08h-40.45c-2.67,0-4.84-2.16-4.84-4.83v-23.21c0-2.67,2.17-4.84,4.84-4.84h40.45c2.67,0,4.83,2.17,4.83,4.84v23.21C551.01,580.92,548.85,583.08,546.18,583.08H546.18ZM510.56,573.42h30.79v-13.55h-30.79S510.56,573.42,510.56,573.42Z"/><path d="M605.36,583.08h-40.45c-2.67,0-4.83-2.16-4.83-4.83v-23.21c0-2.67,2.16-4.84,4.83-4.84h40.45c2.67,0,4.84,2.17,4.84,4.84v23.21C610.2,580.92,608.03,583.08,605.36,583.08H605.36ZM569.75,573.42h30.78v-13.55h-30.78S569.75,573.42,569.75,573.42Z"/><path d="M546.18,628.18h-40.45c-2.67,0-4.84-2.17-4.84-4.84v-23.21c0-2.67,2.17-4.83,4.84-4.83h40.45c2.67,0,4.83,2.16,4.83,4.83v23.21C551.01,626.01,548.85,628.18,546.18,628.18H546.18ZM510.56,618.51h30.79v-13.54h-30.79V618.51Z"/><path d="M605.36,628.18h-40.45c-2.67,0-4.83-2.17-4.83-4.84v-23.21c0-2.67,2.16-4.83,4.83-4.83h40.45c2.67,0,4.84,2.16,4.84,4.83v23.21C610.2,626.01,608.03,628.18,605.36,628.18H605.36ZM569.75,618.51h30.78v-13.54h-30.78V618.51Z"/></g><g fill="currentColor"><path d="M859.31,442.82v108.35h135.71v-108.35h17.51v245.88h-17.51v-122.94h-135.71v122.94h-17.51v-245.88H859.31Z"/><path d="M1114.31,692.72c-45.24,0-80.26-35.39-80.26-90.11,0-59.83,39.4-93.03,82.81-93.03,48.52,0,81.35,36.48,81.35,90.11,0,64.94-44.87,93.03-83.54,93.03H1114.31ZM1115.4,678.13c36.48,0,65.3-32.84,65.3-77.71,0-32.1-17.87-76.24-64.2-76.24s-64.94,39.76-64.94,77.34c0,43.77,27.73,76.61,63.48,76.61H1115.4Z"/><path d="M1218.65,555.55c0-16.05-.37-28.09-1.46-41.95h16.41l1.1,30.64h.73c11.31-20.06,28.09-34.66,56.91-34.66,24.07,0,42.68,16.06,50.34,37.94h.73c4.74-10.21,11.31-18.24,17.88-23.71,11.3-9.12,22.98-14.23,41.58-14.23,17.15,0,57.28,9.49,57.28,75.88v103.24h-17.51v-101.78c0-39.4-15.32-62.74-45.6-62.74-21.89,0-39.04,16.41-45.97,34.65-1.46,5.11-2.92,10.95-2.92,17.51v112.36h-17.51v-109.8c0-31.38-14.96-54.72-43.41-54.72-23.35,0-41.95,18.97-48.52,39.4-1.46,5.1-2.55,10.94-2.55,17.14v107.98h-17.51V555.55Z"/><path d="M1496.99,599.33c0,55.81,30.65,78.07,66.76,78.07,25.54,0,38.67-5.11,48.52-9.86l4.38,13.5c-6.57,3.65-24.44,11.31-55.09,11.31-50.34,0-81.71-36.48-81.71-87.92,0-58.37,33.56-94.85,78.8-94.85,57.27,0,68.21,54,68.21,79.17,0,4.74,0,7.29-.73,10.58H1496.99ZM1608.62,585.46c.37-24.44-9.85-61.28-52.16-61.28-38.67,0-55.09,34.29-58.37,61.28H1608.62Z"/><path d="M1837.87,681.41c-10.58,5.11-33.93,10.94-63.84,10.94-78.07,0-125.5-48.88-125.5-123.67,0-80.98,56.55-129.5,131.7-129.5,29.55,0,50.34,5.83,59.46,10.58l-9.48,35.75c-11.68-5.11-28.09-9.49-48.16-9.49-49.98,0-86.09,31.37-86.09,90.47,0,54,31.37,88.29,85.73,88.29,17.87,0,36.84-3.65,48.88-8.76L1837.87,681.41Z"/><path d="M1938.56,692.72c-49.98,0-89.02-34.3-89.02-91.57s38.31-94.12,91.93-94.12,88.29,37.21,88.29,91.2c0,65.3-45.97,94.49-90.84,94.49H1938.56ZM1940.02,660.25c25.53,0,43.41-24.81,43.41-60.92,0-27.73-12.41-59.83-43.05-59.83s-44.51,31.01-44.51,60.56c0,34.29,17.15,60.19,43.78,60.19H1940.02Z"/><path d="M2191.33,683.23c-9.48,4.38-28.09,9.12-50.34,9.12-55.45,0-91.57-35.75-91.57-90.83s36.48-94.49,98.87-94.49c16.41,0,33.19,3.65,43.41,8.03l-8.03,33.92c-7.29-3.64-17.87-6.93-33.93-6.93-34.29,0-54.72,25.17-54.35,57.64,0,36.48,23.71,57.28,54.35,57.28,15.33,0,26.64-3.29,35.39-6.94L2191.33,683.23Z"/><path d="M2260.39,589.11h.73c4.38-6.93,9.49-14.59,13.86-20.79l43.42-57.28h53.99l-66.03,72.6,75.15,105.06h-55.09l-51.07-78.43-14.96,17.88v60.55h-44.87v-259.37h44.87V589.11Z"/><path d="M2398.54,570.14c0-23.35-.73-42.32-1.46-59.1h39.4l2.19,27.36h.73c13.13-20.06,33.93-31.37,60.92-31.37,40.86,0,74.79,35.02,74.79,90.47,0,64.21-40.5,95.22-80.99,95.22-22.25,0-40.86-9.49-49.98-23.72h-.73v91.94h-44.87V570.14ZM2443.41,614.28c0,4.38.37,8.39,1.1,12.41,4.74,18.24,20.43,31.37,39.76,31.37,28.46,0,45.24-23.71,45.24-58.73,0-31.38-15.32-56.91-44.14-56.91-18.61,0-35.76,13.49-40.5,33.19-.73,3.65-1.46,7.66-1.46,11.31V614.28Z"/><path d="M2626.73,485.51c-14.96,0-24.81-10.95-24.81-24.08,0-13.86,10.22-24.44,25.17-24.44s24.81,10.58,25.18,24.44c0,13.13-9.85,24.08-25.18,24.08H2626.73ZM2604.48,688.7v-177.66h44.87v177.66H2604.48Z"/><path d="M2740.22,465.44v45.6h42.68v33.57h-42.68v78.06c0,21.89,5.84,32.84,22.98,32.84,8.03,0,12.41-.37,17.51-1.83l.73,33.93c-6.56,2.55-18.6,4.74-32.46,4.74-16.79,0-30.28-5.47-38.67-14.59-9.85-10.22-14.23-26.63-14.23-49.98v-83.17h-25.17v-33.57h25.17v-33.19L2740.22,465.44Z"/></g></svg>`;
const LOG = "[home-cockpit]";

// ---------------------------------------------------------------------------
// Kleine Helfer
// ---------------------------------------------------------------------------

const clone = (o) => JSON.parse(JSON.stringify(o ?? null));
const asList = (v) => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);
const lower = (s) => String(s ?? "").toLowerCase();

/** Pfad aus einem Namen: „1. Obergeschoss“ → „1-obergeschoss“, „Küche“ → „kueche“. */
function slug(name) {
  return lower(name)
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Sucht in einem Objekt {id: {name}} nach ID oder Name (Groß/Klein egal). */
function resolveId(map, idOrName, idKey) {
  if (!idOrName) return null;
  if (map[idOrName]) return idOrName;
  const wanted = lower(idOrName);
  const hit = Object.values(map).find((x) => lower(x.name) === wanted);
  return hit ? hit[idKey] : null;
}

/** Wert aus einer Zuordnung, die nach Bereichs-ID ODER Bereichsname indiziert sein darf. */
function byArea(map, area) {
  if (!map || !area) return undefined;
  if (map[area.area_id] !== undefined) return map[area.area_id];
  const key = Object.keys(map).find((k) => lower(k) === lower(area.name));
  return key !== undefined ? map[key] : undefined;
}

/** Alle Entitäts-IDs, die irgendwo in einer (Hand-)Konfiguration vorkommen. */
function collectEntityIds(node, out = new Set()) {
  if (Array.isArray(node)) {
    node.forEach((n) => collectEntityIds(n, out));
  } else if (node && typeof node === "object") {
    for (const [k, v] of Object.entries(node)) {
      if ((k === "entity" || k === "entity_id") && typeof v === "string") out.add(v);
      else if (k === "entities" && Array.isArray(v)) {
        v.forEach((x) => (typeof x === "string" ? out.add(x) : collectEntityIds(x, out)));
      } else collectEntityIds(v, out);
    }
  }
  return out;
}

/** Alle Pfade von Ansichten. */
/**
 * Absoluter Pfad innerhalb dieses Dashboards. HA erwartet bei navigation_path/back_path
 * „/dashboard-xyz/ansicht“. Das Dashboard kennt seine eigene URL nicht → aus der Adresse lesen,
 * oder in der Konfiguration `dashboard_path: /mein-dashboard` fest angeben.
 */
function absPath(config, path) {
  if (!path || path.startsWith("/")) return path;
  const base = config.dashboard_path || "/" + (globalThis.location?.pathname.split("/")[1] || "lovelace");
  return `${base}/${path}`;
}

const pathsOf = (views) => new Set(asList(views).map((v) => v && v.path).filter(Boolean));

// ---------------------------------------------------------------------------
// Labels (Name → ID). Kurz zwischengespeichert, damit neue Labels ohne Neuladen ankommen.
// ---------------------------------------------------------------------------

let _labels = null;
let _labelsAt = 0;
async function loadLabels(hass) {
  if (_labels && Date.now() - _labelsAt < 60_000) return _labels;
  const map = {};
  try {
    const labels = await hass.callWS({ type: "config/label_registry/list" });
    for (const l of labels) {
      map[lower(l.label_id)] = l.label_id;
      map[lower(l.name)] = l.label_id;
    }
  } catch (err) {
    // Ohne Admin-Rechte evtl. nicht lesbar → dann gehen nur Label-IDs.
    console.warn(LOG, "Label-Liste nicht lesbar, nur Label-IDs möglich", err);
  }
  _labels = map;
  _labelsAt = Date.now();
  return map;
}

// ---------------------------------------------------------------------------
// Home Rhythm (ab 0.9.13): welche Bereiche einen Home-Rhythm-Raum haben
// ---------------------------------------------------------------------------

let _hr = null;
let _hrAt = 0;
const _hrNow = () => _hr || {};
/** Bereichs-ID → Home-Rhythm-Raum (der erste je Bereich, wie die Karte selbst). {} ohne Home Rhythm. */
async function loadHomeRhythm(hass) {
  if (_hr && Date.now() - _hrAt < 30_000) return _hr;
  const map = {};
  try {
    const res = await hass.callWS({ type: "home_rhythm/rooms" });
    for (const r of asList(res && res.rooms)) if (r && r.area_id && !map[r.area_id]) map[r.area_id] = r;
  } catch (err) {
    // nicht installiert oder älter als 0.9.13 → Räume wie bisher (Thermostat-Karten)
  }
  _hr = map;
  _hrAt = Date.now();
  return map;
}

/** Home-Rhythm-Raum dieses Bereichs, sofern Home Rhythm genutzt werden soll. */
const hrRoomFor = (config, hrMap, area) =>
  (config.home_rhythm === false || !area || !hrMap) ? null : hrMap[area.area_id] || null;

/** Karte für einen Bereich: über `area:` (Home Rhythm sucht den Raum), alte Zuordnung `home_rhythm_rooms` hat Vorrang. */
function hrCardConf(config, area, layout, extra = {}) {
  const room = byArea(config.home_rhythm_rooms, area);
  return { type: "custom:home-rhythm-card", ...(room ? { room } : { area: area.area_id }), layout, ...extra };
}

// ---------------------------------------------------------------------------
// Modell: Entitäten, Bereiche, Etagen aufbereiten
// ---------------------------------------------------------------------------

/** Bereich einer Entität: eigener Bereich, sonst der des Geräts. */
function areaOf(hass, ent) {
  if (ent.area_id) return ent.area_id;
  const dev = ent.device_id ? (hass.devices || {})[ent.device_id] : null;
  return dev ? dev.area_id || null : null;
}

/**
 * Alle Entitäten mit den Feldern, nach denen gefiltert wird.
 * Ausgeblendete und Diagnose-/Konfig-Entitäten fallen raus (mit Grund, für „Nicht zugeordnet“).
 */
function collectEntities(hass) {
  const out = [];
  const areas = hass.areas || {};
  for (const [entityId, ent] of Object.entries(hass.entities || {})) {
    const st = hass.states[entityId];
    if (!st) continue; // gerade nicht vorhanden (deaktiviert, Integration lädt nicht)
    const areaId = areaOf(hass, ent);
    const area = areaId ? areas[areaId] : null;
    out.push({
      entity_id: entityId,
      domain: entityId.split(".")[0],
      device_class: st.attributes.device_class || null,
      labels: ent.labels || [],
      area_id: areaId,
      floor_id: area ? area.floor_id || null : null,
      platform: ent.platform || null,
      device_id: ent.device_id || null,
      name: st.attributes.friendly_name || entityId,
      hidden: !!ent.hidden,
      category: ent.entity_category || null,
      state: st.state,
    });
  }
  return out;
}

/**
 * Löst die Struktur auf: welche Etagen, welche Bereiche, welche Pfade.
 * Wird von allen Strategien gleich berechnet, damit Pfade/Rückwege übereinstimmen.
 */
function buildLayout(config, hass) {
  const floorsAll = hass.floors || {};
  const areasAll = hass.areas || {};
  const handPaths = new Set([...pathsOf(config.views_before), ...pathsOf(config.views_after)]);

  // Etagen: Reihenfolge aus der Konfiguration, sonst nach Ebene (level)
  let floorIds;
  if (config.floors) {
    floorIds = asList(config.floors).map((f) => {
      const id = resolveId(floorsAll, f, "floor_id");
      if (!id) console.warn(LOG, `Etage „${f}“ nicht gefunden`);
      return id;
    }).filter(Boolean);
  } else {
    floorIds = Object.values(floorsAll)
      .sort((a, b) => (a.level ?? 0) - (b.level ?? 0))
      .map((f) => f.floor_id);
  }

  const floors = floorIds.map((id) => ({
    floor_id: id,
    name: floorsAll[id].name,
    icon: floorsAll[id].icon || "mdi:home-floor-" + (floorsAll[id].level ?? 0),
    areaIds: Object.values(areasAll).filter((a) => a.floor_id === id).map((a) => a.area_id),
  }));

  // Optionale Pseudo-Etage für Bereiche ohne Etage (z. B. Garten, Einfahrt)
  if (config.outside && asList(config.outside.areas).length) {
    floors.push({
      floor_id: "_outside",
      name: config.outside.name || "Außen",
      icon: config.outside.icon || "mdi:tree",
      areaIds: asList(config.outside.areas).map((a) => {
        const id = resolveId(areasAll, a, "area_id");
        if (!id) console.warn(LOG, `Bereich „${a}“ (outside) nicht gefunden`);
        return id;
      }).filter(Boolean),
    });
  }

  const offAreas = new Set(asList(config.areas_off).map((a) => resolveId(areasAll, a, "area_id")).filter(Boolean));
  const ownIcon = (id, name) => byArea(config.icons, { area_id: id, name });
  floors.forEach((f) => { f.icon = ownIcon(f.floor_id, f.name) || f.icon; });
  const sortAreas = (all) => {
    const ids = all.filter((id) => !offAreas.has(id));
    const order = asList(config.area_order).map((a) => resolveId(areasAll, a, "area_id"));
    return [...ids].sort((a, b) => {
      const ia = order.indexOf(a), ib = order.indexOf(b);
      if (ia !== -1 || ib !== -1) return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
      return areasAll[a].name.localeCompare(areasAll[b].name, "de");
    });
  };

  const homePath = config.home_path || (asList(config.views_before)[0] || {}).path || "uebersicht";
  const pathOverride = (area) => byArea(config.paths, area);

  for (const f of floors) {
    f.path = byArea(config.paths, { area_id: f.floor_id, name: f.name }) || slug(f.name);
    f.hand = handPaths.has(f.path); // Handseite ersetzt die generierte Etagenseite
  }
  // Pfade müssen eindeutig sein: Raum „Keller“ auf Etage „Keller“ → keller-raum
  const floorPaths = new Set(floors.filter((f) => !f.hand).map((f) => f.path));
  const usedAreaPaths = new Set();
  for (const f of floors) {
    f.areas = sortAreas(f.areaIds).map((id) => {
      const area = areasAll[id];
      let path = pathOverride(area) || slug(area.name);
      if (!handPaths.has(path)) {
        const base = path; let n = 1;
        while (floorPaths.has(path) || usedAreaPaths.has(path)) path = `${base}-${n++ === 1 ? "raum" : n}`;
      }
      usedAreaPaths.add(path);
      return {
        area_id: id,
        name: area.name,
        icon: ownIcon(id, area.name) || area.icon || "mdi:door",
        path,
        hand: handPaths.has(path), // Handseite ersetzt die generierte Raumseite
      };
    });
  }
  return { floors, homePath, handPaths };
}

// ---------------------------------------------------------------------------
// Filter
// ---------------------------------------------------------------------------

/** Prüft eine UND-Gruppe, z. B. {domain: "switch", label: "licht"}. */
function matchGroup(e, g, ctx) {
  if (g.domain && !asList(g.domain).includes(e.domain)) return false;
  if (g.device_class && !asList(g.device_class).includes(e.device_class)) return false;
  if (g.integration && !asList(g.integration).includes(e.platform)) return false;
  if (g.entity_id && !asList(g.entity_id).includes(e.entity_id)) return false;
  if (g.area) {
    const ids = asList(g.area).map((a) => resolveId(ctx.hass.areas || {}, a, "area_id"));
    if (!ids.includes(e.area_id)) return false;
  }
  if (g.floor) {
    const ids = asList(g.floor).map((f) => resolveId(ctx.hass.floors || {}, f, "floor_id"));
    if (!ids.includes(e.floor_id)) return false;
  }
  if (g.name_contains) {
    // mehrere Teilwörter = eines davon muss vorkommen
    const n = lower(e.name) + " " + lower(e.entity_id);
    if (!asList(g.name_contains).some((w) => n.includes(lower(w)))) return false;
  }
  if (g.label) {
    // Name oder ID, Groß/Klein egal
    const wanted = asList(g.label).map((l) => lower(ctx.labels[lower(l)] || l));
    if (!wanted.some((l) => e.labels.some((x) => lower(x) === l))) return false;
  }
  return true;
}

/** Baustein: mindestens eine `any`-Gruppe passt (oder keine angegeben) und keine `not`-Gruppe. */
function matchBlock(e, block, ctx) {
  const any = asList(block.any);
  if (any.length && !any.some((g) => matchGroup(e, g, ctx))) return false;
  if (asList(block.not).some((g) => matchGroup(e, g, ctx))) return false;
  return true;
}

/**
 * Entitäten, die nie in einen Raum gehören (Personen, Automationen, Updates …).
 * Sie zählen unter „Nicht zugeordnet“ nicht mit; Bausteine dürfen sie trotzdem zeigen.
 */
const SYSTEM_DOMAINS = new Set(["person", "zone", "sun", "tts", "stt", "conversation", "wake_word", "update",
  "automation", "script", "scene", "timer", "counter", "schedule", "todo", "calendar", "event", "notify",
  "device_tracker", "ai_task", "image", "tag"]);
/**
 * Gerätedetails: Zählerstände, elektrische Feinwerte, Einstellungen von Geräten. Gehören zum Gerät,
 * nicht als eigene Karte in den Raum – zählen unter „Nicht zugeordnet“ nicht mit (`count_details: true` = doch).
 */
const DETAIL_CLASSES = {
  sensor: ["battery", "energy", "power_factor", "apparent_power", "reactive_power", "current", "voltage", "frequency",
    "data_rate", "data_size", "signal_strength", "timestamp", "duration"],
  binary_sensor: ["connectivity", "power", "update"],
  button: ["restart", "identify", "update"],
};
function detailWhy(e, config) {
  if (config.count_details === true) return null;
  if (e.domain === "number" || e.domain === "select") return "Einstellung (" + e.domain + ")";
  if ((DETAIL_CLASSES[e.domain] || []).includes(e.device_class)) return "Gerätedetail (" + e.device_class + ")";
  return null;
}

/** Name für einen neuen Baustein aus Domäne/Geräteklasse. */
const BLOCK_NAMES = { valve: "Bewässerung", camera: "Kamera", occupancy: "Anwesenheit", motion: "Bewegung", smoke: "Rauchmelder",
  siren: "Sirene", atmospheric_pressure: "Luftdruck", aqi: "Luftqualität", gas: "Gas", running: "Läuft", remote: "Fernbedienung",
  button: "Tasten", lock: "Schlösser", vacuum: "Saugroboter", water_heater: "Warmwasser", humidifier: "Luftbefeuchter" };
const blockNameFor = (domain, dc) => BLOCK_NAMES[dc] || BLOCK_NAMES[domain] || (dc ? `${domain} · ${dc}` : domain);

/** Domänen, deren Zustand „unbekannt“ normal ist (nie gedrückt) – nie „verwaist“. */
const STATELESS_DOMAINS = new Set(["button", "input_button", "scene", "event", "notify"]);

/** Passt die Entität auf eine Regel aus `ignore` (nur für „Nicht zugeordnet“)? Gibt die Regel als Text zurück. */
function ignoredWhy(e, config, ctx) {
  const g = asList(config.ignore).find((x) => x && Object.keys(x).length && matchGroup(e, x, ctx));
  if (!g) return null;
  return "ignoriert: " + Object.entries(g).map(([k, v]) => `${(CRITERIA_TEXT[k] || k)} ${listText(v)}`).join(" + ");
}
const CRITERIA_TEXT = { integration: "Integration", domain: "Domäne", name_contains: "Stichwort", device_class: "Geräteklasse", label: "Label", area: "Bereich" };

/** Grundausschluss: in HA ausgeblendet, Diagnose/Konfig, oder in `exclude` gelistet. */
function excludedWhy(e, config) {
  if (asList(config.exclude).includes(e.entity_id)) return "in „exclude“ gelistet";
  if (e.hidden) return "in HA ausgeblendet";
  if (e.category) return e.category === "diagnostic" ? "Diagnose-Entität" : "Konfigurations-Entität";
  return null;
}

/**
 * Verteilt die Entitäten eines Bereichs auf die Bausteine (erster Treffer gewinnt).
 * Rückgabe: [{block, hits:[e]}] in Baustein-Reihenfolge plus Set der vergebenen IDs.
 */
function assignBlocks(ents, blocks, ctx, opts = {}) {
  const claimed = new Set();
  const result = blocks.map((block) => ({ block, hits: [], hidden: [] }));
  // Von Hand in einen Baustein geholt (`include`): gehört nur dorthin, unabhängig von den Regeln
  const owner = new Map();
  result.forEach((r) => { if (!r.block.shared) asList(r.block.include).forEach((id) => { if (!owner.has(id)) owner.set(id, r); }); });
  // Vergabe-Reihenfolge: `order` (Indizes) oder Baustein-Reihenfolge; geteilte Bausteine zuletzt
  const order = opts.order || result.map((_, i) => i);
  for (const pass of [false, true]) {
    order.map((i) => result[i]).forEach((r) => {
      if (!!r.block.shared !== pass) return;
      const blockEx = asList(r.block.exclude); // Ausnahmen je Baustein („hier nicht zeigen“)
      let hits = ents.filter((e) => {
        const own = pass ? undefined : owner.get(e.entity_id);
        return (pass || !claimed.has(e.entity_id)) && !blockEx.includes(e.entity_id) && (own ? own === r : matchBlock(e, r.block, ctx));
      });
      // bevorzugte Entitäten (z. B. Raumfühler aus Home Rhythm) zuerst – wichtig bei `limit`
      const pref = opts.prefer;
      const ord = new Map(asList(r.block.order).map((id, i) => [id, i])), at = (e) => (ord.has(e.entity_id) ? ord.get(e.entity_id) : Infinity);
      hits.sort((a, b) => (at(a) === at(b) ? 0 : at(a) - at(b)) || (pref ? pref.has(b.entity_id) - pref.has(a.entity_id) : 0) || a.name.localeCompare(b.name, "de"));
      const hide = new Set(asList(r.block.hide)); // ausgeblendet: belegt das Gerät, zeigt es aber nicht
      r.hidden = hits.filter((e) => hide.has(e.entity_id)); hits = hits.filter((e) => !hide.has(e.entity_id));
      if (r.block.limit) hits = hits.slice(0, r.block.limit); // erst begrenzen, dann vergeben
      if (!pass) [...hits, ...r.hidden].forEach((e) => claimed.add(e.entity_id));
      r.hits = hits;
    });
  }
  return { result, claimed };
}

// ---------------------------------------------------------------------------
// Karten bauen
// ---------------------------------------------------------------------------

/**
 * „Küche Dimmer Schrank“ im Bereich „Küche“ → „Dimmer Schrank“. undefined = HA-Standardname.
 * Trennzeichen nach dem Bereichsnamen fallen mit weg („Küche-Backofen“ → „Backofen“);
 * gekürzt wird nur ein ganzes Wort („Bad“ kürzt „Badewanne“ nicht).
 */
const NAME_SEP = "\\s\\-–—_:·,/|";
function shortName(name, areaName, enabled) {
  if (!enabled || !areaName) return undefined;
  const re = new RegExp("^[" + NAME_SEP + "]*" + areaName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    + "(?=$|[" + NAME_SEP + "()])[" + NAME_SEP + "]*", "i");
  const s = name.replace(re, "").trim();
  return s && s !== name ? s.charAt(0).toUpperCase() + s.slice(1) : undefined;
}

// ---------------------------------------------------------------------------
// Kartenvorlagen: beliebige Karte mit Platzhaltern
// ---------------------------------------------------------------------------

/**
 * Ersetzt Platzhalter in einer Karte (tief, auch in tap_action usw.).
 * Ein Wert, der GENAU "{entities}" ist, wird durch die Liste der Entitäts-IDs ersetzt.
 */
function fillPlaceholders(node, map, list) {
  if (typeof node === "string") {
    if (node === "{entities}") return list || [];
    return node.replace(/\{(entity|name|area|area_id|entity_name)\}/g, (m) => (map[m] !== undefined ? map[m] : m));
  }
  if (Array.isArray(node)) return node.map((n) => fillPlaceholders(n, map, list));
  if (node && typeof node === "object") {
    const out = {};
    for (const [k, v] of Object.entries(node)) out[k] = fillPlaceholders(v, map, list);
    return out;
  }
  return node;
}

/**
 * Macht aus einer vorhandenen Karte eine Vorlage: die Entität wird zu {entity},
 * ein gesetzter Name zu {name}. Karten mit `entities`-Liste werden „eine Karte für alle“.
 */
function makeTemplate(card, label) {
  const ent = typeof card.entity === "string" ? card.entity : null;
  const nm = typeof card.name === "string" && card.name.trim() ? card.name : null;
  const per = !ent && Array.isArray(card.entities) ? "all" : "entity";
  const walk = (n, key) => {
    if (typeof n === "string") {
      if (nm && key === "name" && n === nm) return "{name}";
      return ent ? n.split(ent).join("{entity}") : n;
    }
    if (Array.isArray(n)) return n.map((x) => walk(x, key));
    if (n && typeof n === "object") {
      const o = {};
      for (const [k, v] of Object.entries(n)) o[k] = per === "all" && k === "entities" && n === card ? "{entities}" : walk(v, k);
      return o;
    }
    return n;
  };
  return { label: label || card.type, per, card: walk(card, null) };
}

/** Live-Sichtbarkeit (HA wertet `visibility` selbst aus, auch nach dem Generieren). */
function withVisibility(card, block, entityId) {
  if (block.visible_state === undefined) return card;
  return {
    ...card,
    visibility: [{ condition: "state", entity: entityId, state: String(block.visible_state) }],
  };
}

/** Wartet kurz, ob eine Custom Card geladen wird (Ressourcen laden manchmal später). */
async function cardAvailable(tag, ms = 3000) {
  if (customElements.get(tag)) return true;
  return Promise.race([
    customElements.whenDefined(tag).then(() => true),
    new Promise((r) => setTimeout(() => r(false), ms)),
  ]);
}

// Das Dashboard wird in jedem Browser neu erzeugt – deshalb weiß HomeCockpit, auf welchem Gerät es läuft.
const DEVICE_KEY = "homecockpit-device";
/** { device: phone|tablet|pc, system: ios|android|other } dieses Browsers; Geräteart je Browser fest einstellbar */
function detectDevice(nav = navigator, scr = window.screen) {
  const ua = nav.userAgent || "", mac = /Macintosh/.test(ua) && nav.maxTouchPoints > 1; // iPad meldet sich als Mac
  const system = /iPhone|iPad|iPod/.test(ua) || mac ? "ios" : /Android|Silk/.test(ua) ? "android" : "other";
  const side = Math.min(scr.width || 9999, scr.height || 9999);
  const device = /iPhone|iPod/.test(ua) ? "phone" : /iPad/.test(ua) || mac ? "tablet" : system === "android" ? (side < 600 ? "phone" : "tablet") : "pc";
  return { device, system };
}
let _devInfo = null;
function deviceInfo() {
  if (_devInfo) return _devInfo;
  const d = detectDevice(); let own = null; try { own = localStorage.getItem(DEVICE_KEY); } catch (e) { /* kein Speicher */ }
  return (_devInfo = { ...d, ...(["phone", "tablet", "pc"].includes(own) ? { device: own } : {}) });
}
const devOf = (config) => (config && config._dev) || deviceInfo();
const showsOn = (only, dev) => !only || ((!only.device || asList(only.device).includes(dev.device)) && (!only.system || asList(only.system).includes(dev.system)));
/** Eigene Reihenfolge: genannte zuerst sortieren, alle anderen bleiben hinter ihrem Vorgänger */
function orderBy(list, ids, idOf) {
  const pos = new Map(asList(ids).map((id, i) => [id, i])); if (!pos.size) return list;
  const head = [], groups = [];
  list.forEach((x) => { const p = pos.get(idOf(x)); if (p !== undefined) groups.push([p, [x]]); else (groups.length ? groups[groups.length - 1][1] : head).push(x); });
  return [...head, ...groups.sort((a, b) => a[0] - b[0]).flatMap((g) => g[1])];
}
const isOwnKey = (k) => /^hc_(only|device|order|id)$/.test(k);
const noOwn = (o) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => !isOwnKey(k)));
/** Karte so, wie sie auf diesem Gerät aussieht – ohne die eigenen Schlüssel */
function devCard(card, dev) {
  if (!card || typeof card !== "object") return card;
  if (!Object.keys(card).some(isOwnKey) && !Array.isArray(card.cards)) return card;
  const out = noOwn(mergeLook(card, (card.hc_device || {})[dev.device]));
  if (Array.isArray(card.cards)) out.cards = devList(card, dev);
  return out;
}
/** Sichtbare Karten eines Abschnitts oder einer Gruppe, in der Reihenfolge dieses Geräts */
function devList(cont, dev) {
  return orderBy(asList(cont.cards).filter((c) => !c || showsOn(c.hc_only, dev)), (cont.hc_order || {})[dev.device], (c) => c && c.hc_id).map((c) => devCard(c, dev));
}
function devView(view, dev) {
  const v = noOwn(view); if (Array.isArray(view.cards)) v.cards = devList(view, dev);
  if (Array.isArray(view.sections)) v.sections = view.sections.filter((x) => showsOn(x.hc_only, dev)).map((x) => ({ ...noOwn(x), ...(Array.isArray(x.cards) ? { cards: devList(x, dev) } : {}) }));
  return v;
}
/** Fertige Zelle: Aussehen aller Stufen, zuletzt die des Geräts */
function finishCell(cell, dev) { const only = cell.card && cell.card.hc_only; return { ...cell, only, card: devCard(cell.card, dev) }; }

/**
 * Legt Aussehen über eine Karte: spätere Stufen gewinnen, `grid_options` wird zusammengeführt,
 * `null` heißt „zurück auf Standard“ (entfernt den Wert einer früheren Stufe).
 */
function mergeLook(card, ...looks) {
  const out = { ...card };
  for (const look of looks) for (const [k, v] of Object.entries(look || {})) {
    if (v === null) delete out[k];
    else if (k === "grid_options" && v && typeof v === "object") {
      const g = { ...(out.grid_options || {}) };
      Object.entries(v).forEach(([a, b]) => { if (b === null) delete g[a]; else g[a] = b; });
      if (Object.keys(g).length) out.grid_options = g; else delete out.grid_options;
    } else out[k] = v;
  }
  return out;
}

/** Feste Karten eines Bausteins einreihen: `after` = Kennung davor, „^“ = ganz vorne, sonst ans Ende. */
function withExtras(cells, extras) {
  const out = [...cells];
  asList(extras).forEach((x) => {
    if (!x || !x.card) return;
    const cell = { id: x.id, card: x.card, extra: x }, i = x.after === "^" ? -1 : out.findIndex((c) => c.id === x.after);
    if (x.after === "^") out.unshift(cell); else if (i < 0) out.push(cell); else out.splice(i + 1, 0, cell);
  });
  return out;
}

/** Karten eines Bausteins mit Kennung: [{ id: Gerät oder null, card, extra? }] */
async function blockCells(block, ents, area, config) {
  const kind = block.card || "tile", dev = devOf(config), D = (block.by_device || {})[dev.device] || {}, off = asList(D.hide);
  ents = orderBy(off.length ? ents.filter((e) => !off.includes(e.entity_id)) : ents, D.order, (e) => e.entity_id);
  const cards = ents.length || kind === "home-rhythm" ? await baseCards(block, ents, area, config) : [];
  const each = cards.length === ents.length && !["entities", "home-rhythm"].includes(kind) && !(kind === "template" && ((config.templates || {})[block.template] || {}).per === "all");
  const here = area ? byArea(block.by_area, area) : null, one = block.by_entity || {}, dHere = area ? byArea(D.by_area, area) : null, dOne = D.by_entity || {};
  const cells = cards.map((c, i) => {
    const id = each ? ents[i].entity_id : null;
    if (kind === "entities" && Array.isArray(c.entities)) c = { ...c, entities: c.entities.map((x) => { const l = { ...one[x.entity], ...dOne[x.entity] }; return { ...x, ...(l.name ? { name: l.name } : {}), ...(l.icon ? { icon: l.icon } : {}) }; }) };
    return { id, base: c, card: mergeLook(c, block.card_options, here, id ? one[id] : null, D.card_options, dHere, id ? dOne[id] : null) };
  });
  return orderBy(withExtras(cells, area ? byArea(block.extra, area) : (block.extra || {})["*"]), D.order, (c) => c.id).map((c) => finishCell(c, dev));
}
const buildCards = async (block, ents, area, config) => (await blockCells(block, ents, area, config)).filter((c) => showsOn(c.only, devOf(config))).map((c) => c.card);

async function baseCards(block, ents, area, config) {
  const kind = block.card || "tile";
  const short = (e) => shortName(e.name, area && area.name, config.shorten_names !== false);

  switch (kind) {
    case "entities":
      return [{
        type: "entities",
        title: block.title === false ? undefined : block.name,
        show_header_toggle: false,
        state_color: true,
        entities: ents.map((e) => ({ entity: e.entity_id, name: short(e) })),
      }];
    case "thermostat":
      return ents.map((e) => withVisibility(
        { type: "thermostat", entity: e.entity_id, show_current_as_primary: true }, block, e.entity_id));
    case "graph":
      // Verlauf wie im Bestand: Sensor-Karte mit Linie
      return ents.map((e) => ({
        type: "sensor", entity: e.entity_id, graph: "line", detail: 2,
        hours_to_show: block.hours || 96, name: short(e),
        grid_options: { columns: 12, rows: 3 },
      }));
    case "home-rhythm": {
      if (!(await cardAvailable("home-rhythm-card"))) {
        return [{ type: "markdown", content: "⚠️ `home-rhythm-card` ist nicht geladen (Ressourcen prüfen)." }];
      }
      return area ? [hrCardConf(config, area, block.layout || "standard")] : [];
    }
    case "template": {
      const tpl = (config.templates || {})[block.template];
      if (!tpl) return [{ type: "markdown", content: `⚠️ Vorlage „${block.template}“ fehlt.` }];
      const areaMap = { "{area}": area ? area.name : "", "{area_id}": area ? area.area_id : "" };
      if (tpl.per === "all") return [fillPlaceholders(tpl.card, areaMap, ents.map((e) => e.entity_id))];
      return ents.map((e) => withVisibility(fillPlaceholders(tpl.card, {
        ...areaMap, "{entity}": e.entity_id, "{entity_name}": e.name,
        "{name}": short(e) || e.name,
      }), block, e.entity_id));
    }
    default: // tile
      return ents.map((e) => withVisibility({
        type: "tile", entity: e.entity_id, name: short(e),
        ...(block.features ? { features: block.features, features_position: block.features_position || "bottom" } : {}),
      }, block, e.entity_id));
  }
}

/** Abschnitt aus Bausteinen (mit Zwischenüberschriften, leere Bausteine fallen weg). */
async function sectionFromBlocks(assigned, area, config) {
  const cards = [];
  for (const { block, hits } of assigned) {
    if (!hits.length && !asList(area ? byArea(block.extra, area) : (block.extra || {})["*"]).length) continue; // „Wenn leer: ausblenden“
    const kind = block.card || "tile", own = await buildCards(block, hits, area, config);
    if (!own.length) continue; // auf diesem Gerät ist nichts zu sehen
    if (block.heading !== false && kind !== "entities" && block.name) {
      cards.push({ type: "heading", heading: block.name, heading_style: "subtitle" });
    }
    cards.push(...own);
  }
  return cards;
}

// ---------------------------------------------------------------------------
// Standard-Bausteine einer Raumseite (aus dem Tablet-Dashboard abgeleitet)
// ---------------------------------------------------------------------------

const DEFAULT_ROOM = {
  left: [
    { name: "Rollladen", card: "tile", any: [{ domain: "cover" }],
      features: [{ type: "cover-open-close" }, { type: "cover-position" }] },
    { name: "Licht & Schalter", card: "entities", any: [{ domain: ["light", "switch", "fan", "input_boolean"] }] },
    { name: "Fenster & Türen", card: "entities",
      any: [{ domain: "binary_sensor", device_class: ["window", "door", "opening", "garage_door"] }] },
    { name: "Medien", card: "tile", any: [{ domain: "media_player" }] },
    { name: "Messwerte", card: "tile",
      any: [{ domain: "sensor", device_class: ["temperature", "humidity", "carbon_dioxide", "pressure",
        "power", "illuminance", "sound_pressure", "moisture", "pm25", "volatile_organic_compounds"] }] },
  ],
  right: [
    { name: "Heizung", card: "thermostat", heading: false, any: [{ domain: "climate" }] },
    { name: "Verlauf", card: "graph", heading: false, limit: 1,
      any: [{ domain: "sensor", device_class: "temperature" }] },
  ],
};

/** Rechte Spalte (Klima) vergibt zuerst – sie ist spezifischer (z. B. „Verlauf“ nimmt einen Temperatursensor). */
const claimOrder = (left, right) => [...right.map((_, i) => left.length + i), ...left.map((_, i) => i)];

function roomBlocks(config) {
  const r = config.room || {};
  return { left: r.left || DEFAULT_ROOM.left, right: r.right || DEFAULT_ROOM.right };
}

/**
 * Plant eine Raumseite: welche Entität in welchen Baustein kommt.
 * Kennt Home Rhythm den Raum (und kein Baustein zeigt schon eine Home-Rhythm-Karte), dann
 *   - steht rechts oben die Home-Rhythm-Karte,
 *   - Thermostate des Raums und alles an deren Geräten (z. B. der Fühler im Thermostat) gehören zu ihr,
 *   - der Verlauf nimmt bevorzugt den Raumfühler aus Home Rhythm – auch wenn er in einem anderen Bereich hängt.
 * Gemeinsam genutzt von Raumseite, „Nicht zugeordnet“ und Editor-Vorschau.
 */
function planRoom(config, area, ctx, all, hr) {
  const { left, right } = roomBlocks(config);
  let ents = all.filter((e) => e.area_id === area.area_id && !excludedWhy(e, config));
  const ownBlock = [...left, ...right].some((b) => b.card === "home-rhythm");
  let hrClaimed = [], prefer;
  if (hr && !ownBlock) {
    const ctl = new Set([...asList(hr.climate_entities), ...asList(hr.ac_entities)]);
    const sensors = new Set(asList(hr.room_temp_entities));
    // Geräte der Thermostate: die von Home Rhythm und alle Thermostate im Raum (auch noch nicht gesteuerte) –
    // ihr eingebauter Fühler ist kein Raumfühler
    const devs = new Set(all.filter((e) => (ctl.has(e.entity_id) || (e.domain === "climate" && e.area_id === area.area_id))
      && e.device_id).map((e) => e.device_id));
    const isHr = (e) => !sensors.has(e.entity_id)
      && (ctl.has(e.entity_id) || e.domain === "climate" || (!!e.device_id && devs.has(e.device_id)));
    hrClaimed = ents.filter(isHr);
    ents = ents.filter((e) => !isHr(e));
    for (const id of sensors) {
      if (ents.some((e) => e.entity_id === id)) continue;
      const e = all.find((x) => x.entity_id === id);
      if (e && !excludedWhy(e, config)) ents.push(e);
    }
    prefer = sensors;
  }
  const { result } = assignBlocks(ents, [...left, ...right], ctx, { order: claimOrder(left, right), prefer });
  return { left, right, result, ents, hr: hr && !ownBlock ? hr : null, hrClaimed };
}

// ---------------------------------------------------------------------------
// Bausteine mitten in festen Seiten: { type: "custom:home-cockpit-block", block: {...} }
// ---------------------------------------------------------------------------

const BLOCK_CARD = "custom:home-cockpit-block";

/** Karten, die sich als Pop-up in die Seite einhängen (dürfen nicht in die Editor-Vorschau). */
function isPopupCard(c) {
  if (!c || typeof c !== "object") return false;
  if (c.type === "custom:bubble-card" && (c.card_type === "pop-up" || c.hash)) return true;
  if (/pop-?up|browser-mod/i.test(String(c.type || "")) && c.type !== "custom:mushroom-template-card") return true;
  // Stapel, die ein Pop-up enthalten, ebenfalls nicht aufbauen
  return Array.isArray(c.cards) && c.cards.some(isPopupCard);
}

/**
 * Verknüpfte Seite: { link: { dashboard: "internet-status", path: "internet" }, title?, path?, icon?, subview? }
 * Die Seite wird bei jedem Laden live aus dem anderen Dashboard geholt – gepflegt wird sie dort.
 */
const _linkCache = new Map();
async function resolveLinked(v, hass) {
  if (!v || !v.link) return v;
  const key = String(v.link.dashboard ?? "");
  let conf = _linkCache.get(key);
  if (!conf || Date.now() - conf.at > 30_000) {
    try { conf = { at: Date.now(), data: await hass.callWS({ type: "lovelace/config", url_path: v.link.dashboard || null }) }; }
    catch (e) { conf = { at: Date.now(), data: null, error: (e && (e.message || e.code)) || String(e) }; }
    _linkCache.set(key, conf);
  }
  const views = conf.data && Array.isArray(conf.data.views) ? conf.data.views : [];
  const src = views.find((x) => x.path === v.link.path) || views[v.link.index ?? -1];
  const meta = { title: v.title, path: v.path, icon: v.icon, ...(v.subview !== undefined ? { subview: v.subview } : {}) };
  Object.keys(meta).forEach((k) => meta[k] === undefined && delete meta[k]);
  const warn = (txt) => ({ ...meta, type: "sections", sections: [{ type: "grid", cards: [{ type: "markdown", content: "⚠️ " + txt }] }] });
  if (conf.error) return warn(`Dashboard **${v.link.dashboard || "Übersicht"}** nicht lesbar: ${conf.error}`);
  if (conf.data && conf.data.strategy) return warn(`Dashboard **${v.link.dashboard}** ist selbst eine Strategie – verknüpfen geht nur mit normalen Dashboards.`);
  if (!src) return warn(`Seite **${v.link.path}** im Dashboard **${v.link.dashboard || "Übersicht"}** nicht gefunden. Vorhanden: ${views.map((x) => x.path || x.title).join(", ") || "keine"}`);
  const out = { ...clone(src), ...meta };
  // Abschnitte ohne Breite der Zielseite anpassen (column_span größer als Spalten → leer bei manchen HA-Versionen)
  if (Array.isArray(out.sections) && out.max_columns) out.sections = out.sections.map((x) => (x.column_span > out.max_columns ? { ...x, column_span: out.max_columns } : x));
  return out;
}

/** Ersetzt in einer festen Seite jede Baustein-Karte durch die erzeugten Karten. */
async function expandHandView(view, config, hass, ctx) {
  if (JSON.stringify(view).includes('"hc_')) view = devView(view, devOf(config)); // nur auf diesem Gerät, Aussehen je Gerät
  if (!JSON.stringify(view).includes(BLOCK_CARD)) return view; // schnell: nichts zu tun
  const ents = collectEntities(hass).filter((e) => !excludedWhy(e, config));
  const expandCards = async (cards) => {
    const out = [];
    for (const c of asList(cards)) {
      if (c && c.type === BLOCK_CARD && c.block) {
        const { result } = assignBlocks(ents, [c.block], ctx);
        out.push(...(await sectionFromBlocks(result, null, config)));
      } else if (c && Array.isArray(c.cards)) {
        out.push({ ...c, cards: await expandCards(c.cards) }); // Stacks
      } else out.push(c);
    }
    return out;
  };
  const v = { ...view };
  if (Array.isArray(v.sections)) v.sections = await Promise.all(v.sections.map(async (sec) => ({ ...sec, cards: await expandCards(sec.cards) })));
  if (Array.isArray(v.cards)) v.cards = await expandCards(v.cards);
  return v;
}

/** Hängt eine Karte unten an eine Ansicht an – als Kopie, die gespeicherte Konfiguration bleibt unberührt. */
function appendCard(view, card) {
  if (!view || view.type === "panel" || view.strategy) return view;
  if (view.type === "sections" || Array.isArray(view.sections)) {
    return { ...view, sections: [...asList(view.sections), { type: "grid", column_span: view.max_columns || 4, cards: [card] }] };
  }
  return { ...view, cards: [...asList(view.cards), card] };
}

// ---------------------------------------------------------------------------
// Dashboard-Strategie: Ansichten-Liste
// ---------------------------------------------------------------------------

/** Knopf „Gestalten“ – nur für Admins (das Dashboard wird je Benutzer erzeugt). */
function withDesignButton(view, path, config, hass) {
  if (!path || !(hass.user && hass.user.is_admin) || config.editor === false || config.design_button === false) return view;
  return appendCard(view, { type: "custom:home-cockpit-design-button", path, base: absPath(config, "") });
}

class HomeCockpitDashboardStrategy extends HTMLElement {
  static async generate(config, hass) {
    const { floors, homePath } = buildLayout(config, hass);
    const views = [];

    // 1. Handseiten vorne (Baustein-Karten darin werden erzeugt)
    const hctx = { hass, labels: await loadLabels(hass) };
    for (const v of asList(config.views_before)) views.push(await expandHandView(await resolveLinked(v, hass), config, hass, hctx));

    // 2. Ohne eigene Startseite: einfache Übersicht mit Etagenknöpfen
    if (!asList(config.views_before).length) {
      views.push({
        title: config.title || "Übersicht", path: homePath, icon: "mdi:home", type: "sections",
        sections: [{ type: "grid", cards: floors.map((f) => ({
          type: "button", name: f.name, icon: f.icon, show_state: false,
          tap_action: { action: "navigate", navigation_path: absPath(config, f.path) },
          grid_options: { columns: 6, rows: 2 },
        })) }],
      });
    }

    // 3. Etagen und Räume (Unterseiten, Rückweg über den Pfeil oben links)
    const tabs = config.floor_tabs === true;
    for (const f of floors) {
      if (!f.hand) views.push({
        title: f.name, path: f.path, icon: f.icon,
        ...(tabs ? {} : { subview: true, back_path: absPath(config, homePath) }),
        strategy: { type: "custom:home-cockpit-floor", floor_id: f.floor_id, parent: config },
      });
      for (const a of f.areas) {
        if (a.hand) continue; // Handseite mit gleichem Pfad vorhanden
        views.push({
          title: a.name, path: a.path, icon: a.icon, subview: true, back_path: absPath(config, f.path),
          strategy: { type: "custom:home-cockpit-room", area_id: a.area_id, parent: config },
        });
      }
    }

    // 4. Eigene Seiten aus Bausteinen (z. B. Heizung, Garten) – vor oder nach den Handseiten
    const pageView = (pg, i) => ({
      title: pg.title, path: pg.path || slug(pg.title), icon: pg.icon || "mdi:view-dashboard-outline",
      ...(pg.subview ? { subview: true, back_path: absPath(config, homePath) } : {}),
      strategy: { type: "custom:home-cockpit-page", page: i, parent: config },
    });
    asList(config.pages).forEach((pg, i) => { if (pg.position !== "end") views.push(pageView(pg, i)); });

    // 5. Handseiten hinten
    for (const v of asList(config.views_after)) views.push(await expandHandView(await resolveLinked(v, hass), config, hass, hctx));
    asList(config.pages).forEach((pg, i) => { if (pg.position === "end") views.push(pageView(pg, i)); });

    // 6. Nicht zugeordnet
    if (config.unassigned_view !== false) {
      views.push({
        title: "Nicht zugeordnet", path: "nicht-zugeordnet", icon: "mdi:help-box-outline",
        subview: !tabs, ...(tabs ? {} : { back_path: absPath(config, homePath) }),
        strategy: { type: "custom:home-cockpit-unassigned", parent: config },
      });
      // Ohne Reiter ist die Unterseite sonst nicht erreichbar → Verweis unten auf der Startseite,
      // nur für Admins (das Dashboard wird je Benutzer erzeugt) und nur, wenn etwas fehlt.
      if (!tabs && hass.user && hass.user.is_admin) {
        let n = 0;
        try { n = (await explainAll(config, hass)).filter((e) => e.status === "missing").length; }
        catch (err) { console.warn(LOG, "Nicht zugeordnet: Zählen fehlgeschlagen", err); }
        const i = Math.max(0, views.findIndex((v) => v && v.path === homePath));
        if (n && views[i]) views[i] = appendCard(views[i], {
          type: "heading", heading: `Nicht zugeordnet (${n})`, heading_style: "subtitle", icon: "mdi:help-box-outline",
          tap_action: { action: "navigate", navigation_path: absPath(config, "nicht-zugeordnet") },
        });
      }
    }

    // Knopf „Gestalten“ auf den festen Seiten (nicht auf verknüpften, die werden anderswo gepflegt)
    const own = new Set([...asList(config.views_before), ...asList(config.views_after)].filter((v) => v && !v.link).map((v) => v.path));
    views.forEach((v, i) => { if (v && !v.strategy && own.has(v.path)) views[i] = withDesignButton(v, v.path, config, hass); });

    // 7. Editor – nur für Admins (das Dashboard wird je Benutzer erzeugt)
    if (hass.user && hass.user.is_admin && config.editor !== false) {
      views.push({ title: "HomeCockpit", path: "homecockpit", icon: "mdi:cog-outline", type: "panel",
        cards: [{ type: "custom:home-cockpit-editor-host" }] });
    }

    if (!floors.length) {
      views.push({ title: "HomeCockpit", cards: [{ type: "markdown",
        content: "Keine Etagen gefunden. Lege in HA Etagen an und ordne die Bereiche zu." }] });
    }
    return { title: config.title || "HomeCockpit", views };
  }
}

// ---------------------------------------------------------------------------
// View-Strategie: Etage → Raumknöpfe
// ---------------------------------------------------------------------------

/**
 * Leitentität für den Raumknopf (Räume ohne Home Rhythm): Thermostat, sonst Temperatursensor.
 * Temperaturen von Messgeräten (Zähler, Zwischenstecker – Geräte mit Leistung/Energie) sind
 * Gerätetemperaturen, keine Raumtemperatur, und zählen nicht.
 */
function leadEntity(ents, config, meterDevices = new Set()) {
  const ok = ents.filter((e) => !excludedWhy(e, config));
  return ok.find((e) => e.domain === "climate" && !e.labels.includes("bt_heizung"))
    || ok.find((e) => e.domain === "climate")
    || ok.find((e) => e.domain === "sensor" && e.device_class === "temperature" && !(e.device_id && meterDevices.has(e.device_id)))
    || null;
}

/** Geräte, die Leistung/Energie/Spannung/Strom messen (Zähler, Zwischenstecker, Relais). */
const meterDevicesOf = (ents) => new Set(ents.filter((e) => e.domain === "sensor" && e.device_id
  && ["power", "energy", "voltage", "current"].includes(e.device_class)).map((e) => e.device_id));

/**
 * Karten einer Etagenseite: Raumknöpfe (Kennung = Bereichsname) und offene Fenster/Türen (Kennung = Entität).
 * Aussehen: floor_rooms / floor_open mit card_options (alle Etagen), by_area (je Etage), by_entity (je Knopf).
 * Gemeinsam genutzt von der Etagenseite und dem Gestalten-Modus.
 */
async function floorCells(parent, floor, hass) {
  const ents = collectEntities(hass);
  const meters = meterDevicesOf(ents);
  const hrMap = await loadHomeRhythm(hass);
  const hrCard = Object.keys(hrMap).length && parent.home_rhythm !== false && await cardAvailable("home-rhythm-card");
  const dev = devOf(parent), here = { area_id: floor.floor_id, name: floor.name }, D = (b) => (b.by_device || {})[dev.device] || {};
  const look = (b, id, card) => mergeLook(card, b.card_options, byArea(b.by_area, here), (b.by_entity || {})[id], D(b).card_options, byArea(D(b).by_area, here), (D(b).by_entity || {})[id]);
  const done = (b, l) => orderBy(l, D(b).order, (c) => c.id).map((c) => finishCell(c, dev));
  const extras = (b) => byArea(b.extra, { area_id: floor.floor_id, name: floor.name });
  const bRooms = parent.floor_rooms || {}, bOpen = parent.floor_open || {};

  const roomCard = (a) => {
    const inArea = ents.filter((e) => e.area_id === a.area_id);
    const fixedLead = byArea(parent.room_lead, { area_id: a.area_id, name: a.name });
    // Räume, die Home Rhythm kennt: Raumknopf von Home Rhythm (Symbol → Bedien-Fenster, Fläche → Raumseite).
    // Ein fest eingestellter `room_lead` hat Vorrang.
    if (hrCard && !fixedLead && hrRoomFor(parent, hrMap, a)) {
      const areaIcon = byArea(parent.icons, { area_id: a.area_id, name: a.name }) || ((hass.areas || {})[a.area_id] || {}).icon;
      return hrCardConf(parent, a, "knopf", {
        name: a.name, ...(areaIcon ? { icon: areaIcon } : {}),
        navigation_path: absPath(parent, a.path), grid_options: { columns: 6, rows: 1 },
      });
    }
    const lead = fixedLead || (leadEntity(inArea, parent, meters) || {}).entity_id;
    const nav = { action: "navigate", navigation_path: absPath(parent, a.path) };
    // Kachel zeigt den Zustand der Leitentität (z. B. „Heizen · 21 °C“), Tippen öffnet den Raum
    if (lead) return { type: "tile", entity: lead, name: a.name, icon: a.icon, tap_action: nav,
      icon_tap_action: nav, grid_options: { columns: 6, rows: 1 } };
    // Ohne Leitgerät: trotzdem eine schmale Kachel wie die anderen Knöpfe (die HA-Schaltfläche wird
    // zu hoch). Die Kachel braucht eine Entität – irgendeine aus dem Raum, Zustand ausgeblendet.
    const any = inArea.find((e) => !excludedWhy(e, parent) && !SYSTEM_DOMAINS.has(e.domain));
    return any
      ? { type: "tile", entity: any.entity_id, name: a.name, icon: a.icon, hide_state: true, color: "disabled",
          tap_action: nav, icon_tap_action: nav, hold_action: { action: "none" }, grid_options: { columns: 6, rows: 1 } }
      : { type: "button", name: a.name, icon: a.icon, show_state: false, tap_action: nav,
          grid_options: { columns: 6, rows: 1 } };
  };
  const hideR = new Set([...asList(bRooms.hide), ...asList(D(bRooms).hide)]), hideO = new Set([...asList(bOpen.hide), ...asList(D(bOpen).hide)]);
  const rooms = withExtras(floor.areas.filter((a) => !hideR.has(a.name)).map((a) => { const base = roomCard(a); return { id: a.name, base, card: look(bRooms, a.name, base) }; }), extras(bRooms));

  // Live-Hinweis: offene Fenster/Türen der Etage (nur sichtbar, solange offen)
  const ord = new Map(asList(bOpen.order).map((id, i) => [id, i])), at = (e) => (ord.has(e.entity_id) ? ord.get(e.entity_id) : Infinity);
  const openings = parent.floor_openings === false ? [] : ents.filter((e) => floor.areas.some((a) => a.area_id === e.area_id)
    && e.domain === "binary_sensor" && ["window", "door", "opening"].includes(e.device_class)
    && !excludedWhy(e, parent) && !hideO.has(e.entity_id)).sort((a, b) => (at(a) === at(b) ? 0 : at(a) - at(b)));
  const open = withExtras(openings.map((e) => { const base = withVisibility({ type: "tile", entity: e.entity_id }, { visible_state: "on" }, e.entity_id); return { id: e.entity_id, base, card: look(bOpen, e.entity_id, base) }; }), extras(bOpen));
  return { rooms: done(bRooms, rooms), open: done(bOpen, open), openings };
}

class HomeCockpitFloorViewStrategy extends HTMLElement {
  static async generate(config, hass) {
    const parent = config.parent || {};
    const { floors } = buildLayout(parent, hass);
    const floor = floors.find((f) => f.floor_id === config.floor_id);
    if (!floor) return { type: "sections", sections: [] };
    const cells = await floorCells(parent, floor, hass), on = (c) => showsOn(c.only, devOf(parent)), rooms = cells.rooms.filter(on), open = cells.open.filter(on), openings = cells.openings.filter((e) => open.some((c) => c.id === e.entity_id));
    const bRooms = parent.floor_rooms || {}, bOpen = parent.floor_open || {};
    const sections = [{ type: "grid", cards: [
      ...(bRooms.heading === false ? [] : [{ type: "heading", heading: floor.name, heading_style: "title" }]), ...rooms.map((c) => c.card)] }];
    if (open.length) {
      sections.push({ type: "grid", cards: [
        ...(bOpen.heading === false || !openings.length ? [] : [{ type: "heading", heading: bOpen.name || "Offen", heading_style: "subtitle", icon: "mdi:window-open-variant",
          visibility: [{ condition: "or", conditions: openings.map((e) => ({ condition: "state", entity: e.entity_id, state: "on" })) }] }]),
        ...open.map((c) => c.card),
      ] });
    }
    return withDesignButton({ type: "sections", max_columns: parent.max_columns || 2, sections }, floor.path, parent, hass);
  }
}

// ---------------------------------------------------------------------------
// View-Strategie: Raum → links Geräte, rechts Klima
// ---------------------------------------------------------------------------

class HomeCockpitRoomViewStrategy extends HTMLElement {
  static async generate(config, hass) {
    const parent = config.parent || {};
    const area = (hass.areas || {})[config.area_id];
    if (!area) return { type: "sections", sections: [] };
    const ctx = { hass, labels: hass._labels || await loadLabels(hass) };
    const hr = hrRoomFor(parent, await loadHomeRhythm(hass), area);
    // Gemeinsam verteilen, damit „erster Treffer gewinnt“ über beide Spalten gilt
    const { left, result, hr: hrUsed } = planRoom(parent, area, ctx, collectEntities(hass), hr);
    const hand = byArea(parent.room_cards, area) || {}, fix = (l) => devList({ cards: asList(l) }, devOf(parent));

    const leftCards = [...fix(hand.before),
      ...(await sectionFromBlocks(result.slice(0, left.length), area, parent))];
    const hrCards = !hrUsed ? [] : (await cardAvailable("home-rhythm-card"))
      ? [hrCardConf(parent, area, "tablet")]
      : [{ type: "markdown", content: "⚠️ `home-rhythm-card` ist nicht geladen (Ressourcen prüfen)." }];
    const rightCards = [...hrCards,
      ...(await sectionFromBlocks(result.slice(left.length), area, parent)), ...fix(hand.after)];

    const sections = [];
    if (leftCards.length) sections.push({ type: "grid", cards: leftCards });
    if (rightCards.length) sections.push({ type: "grid", cards: rightCards });
    if (!sections.length) {
      sections.push({ type: "grid", cards: [{ type: "markdown",
        content: `Im Bereich **${area.name}** passt noch nichts zu den Bausteinen.` }] });
    }
    const me = buildLayout(parent, hass).floors.flatMap((f) => f.areas).find((a) => a.area_id === area.area_id);
    return withDesignButton({ type: "sections", max_columns: parent.max_columns || 2, sections }, me && me.path, parent, hass);
  }
}

// ---------------------------------------------------------------------------
// View-Strategie: eigene Seite → je Baustein ein Abschnitt (optional je Bereich gruppiert)
// ---------------------------------------------------------------------------

/** onlyIndex: nur diesen Baustein darstellen (Editor-Vorschau), Vergabe aber wie auf der echten Seite */
async function buildPageSections(page, config, hass, onlyIndex) {
  const ctx = { hass, labels: hass._labels || await loadLabels(hass) };
  const ents = collectEntities(hass).filter((e) => !excludedWhy(e, config));
  const blocks = asList(page.blocks);
  const { result } = assignBlocks(ents, blocks, ctx);
  const areas = hass.areas || {};
  const sections = [];
  for (const [ri, { block, hits }] of result.entries()) {
    if ((!hits.length && !(block.group_by !== "area" && asList((block.extra || {})["*"]).length)) || (onlyIndex !== undefined && ri !== onlyIndex)) continue;
    if (block.group_by === "area") {
      // ein Abschnitt je Bereich, z. B. „Alle Thermostate“ nach Räumen
      const byA = {};
      hits.forEach((e) => (byA[e.area_id || "_"] = byA[e.area_id || "_"] || []).push(e));
      const ids = Object.keys(byA).sort((a, b) => lower((areas[a] || {}).name || "~").localeCompare(lower((areas[b] || {}).name || "~"), "de"));
      for (const id of ids) {
        const area = areas[id] || null;
        const own = await buildCards(block, byA[id], area, config); if (!own.length) continue;
        sections.push({ type: "grid", cards: [{ type: "heading", heading: area ? area.name : "Ohne Bereich", heading_style: "title" }, ...own] });
      }
    } else {
      const cards = await sectionFromBlocks([{ block: { ...block, heading: false }, hits }], null, config); if (!cards.length) continue;
      sections.push({ type: "grid", cards: [
        ...(block.name && block.heading !== false ? [{ type: "heading", heading: block.name, heading_style: "title" }] : []),
        ...cards] });
    }
  }
  return sections;
}

class HomeCockpitPageViewStrategy extends HTMLElement {
  static async generate(config, hass) {
    const parent = config.parent || {};
    const page = asList(parent.pages)[config.page];
    if (!page) return { type: "sections", sections: [] };
    const sections = await buildPageSections(page, parent, hass);
    if (!sections.length) sections.push({ type: "grid", cards: [{ type: "markdown",
      content: `Auf der Seite **${page.title}** passt noch nichts zu den Bausteinen.` }] });
    return withDesignButton({ type: "sections", max_columns: page.max_columns || parent.max_columns || 3, sections }, page.path || slug(page.title), parent, hass);
  }
}

// ---------------------------------------------------------------------------
// View-Strategie: was nirgends erscheint – mit Grund
// ---------------------------------------------------------------------------

/**
 * Bestimmt für jede Entität, ob und warum sie NICHT im Dashboard erscheint.
 * Exportiert (window.HomeCockpit.explain) für Editor und Tests.
 */
async function explainAll(config, hass) {
  const ctx = { hass, labels: hass._labels || await loadLabels(hass) };
  const { floors } = buildLayout(config, hass);
  const onHand = collectEntityIds([config.views_before, config.views_after, config.room_cards]);
  const areaInfo = {}, offIds = new Set(asList(config.areas_off).map((a) => resolveId(hass.areas || {}, a, "area_id")));
  floors.forEach((f) => f.areas.forEach((a) => (areaInfo[a.area_id] = { floor: f, area: a })));
  const hrMap = await loadHomeRhythm(hass);

  const out = [];
  const all = collectEntities(hass);
  // Je Bereich einmal verteilen (erster Treffer gewinnt) – wie in der Raumseite
  const placed = new Map();
  const elsewhere = new Map(); // Raumfühler, die in einem anderen Raum als Verlauf erscheinen
  for (const areaId of Object.keys(areaInfo)) {
    if (areaInfo[areaId].area.hand) continue; // Handseite: hier wird nichts erzeugt
    const area = { area_id: areaId, name: areaInfo[areaId].area.name };
    const { result, hrClaimed } = planRoom(config, area, ctx, all, hrRoomFor(config, hrMap, area));
    hrClaimed.forEach((e) => { if (!placed.has(e.entity_id)) placed.set(e.entity_id, "Home-Rhythm-Karte"); });
    result.forEach(({ block, hits, hidden }) => [...hits, ...hidden].forEach((e) => {
      if (e.area_id !== areaId) { if (!elsewhere.has(e.entity_id)) elsewhere.set(e.entity_id, `Seite ${area.name} › ${block.name}`); }
      else if (!placed.has(e.entity_id)) placed.set(e.entity_id, block.name);
    }));
  }
  for (const [id, where] of elsewhere) if (!placed.has(id)) placed.set(id, where);
  // Bausteine in festen Seiten
  const handBlocks = [];
  const findBlocks = (n, page) => {
    if (Array.isArray(n)) return n.forEach((x) => findBlocks(x, page));
    if (!n || typeof n !== "object") return;
    if (n.type === BLOCK_CARD && n.block) handBlocks.push({ page, block: n.block });
    Object.values(n).forEach((x) => findBlocks(x, page));
  };
  [...asList(config.views_before), ...asList(config.views_after)].forEach((v) => findBlocks(v, v.title || v.path));
  for (const hb of handBlocks) {
    const { result } = assignBlocks(all.filter((e) => !excludedWhy(e, config)), [hb.block], ctx);
    result[0].hits.forEach((e) => { if (!placed.has(e.entity_id)) placed.set(e.entity_id, `Seite ${hb.page} › ${hb.block.name}`); });
  }
  // Eigene Seiten: Bausteine gelten für alle Bereiche
  for (const pg of asList(config.pages)) {
    const ents = all.filter((e) => !excludedWhy(e, config));
    const { result } = assignBlocks(ents, asList(pg.blocks), ctx);
    result.forEach(({ block, hits }) => hits.forEach((e) => {
      if (!placed.has(e.entity_id)) placed.set(e.entity_id, `Seite ${pg.title} › ${block.name}`);
    }));
  }
  for (let e of all) {
    let status = "shown", why = "";
    const info = areaInfo[e.area_id];
    const pl = placed.get(e.entity_id);
    if (pl && pl.startsWith("Seite ")) {
      why = pl + (onHand.has(e.entity_id) ? " (auch auf Handseite)" : "");
    }
    else if (pl && info && !info.area.hand) {
      why = `${info.floor.name} › ${info.area.name} › ${pl}` + (onHand.has(e.entity_id) ? " (auch auf Handseite)" : "");
    }
    else if (onHand.has(e.entity_id)) { status = "hand"; why = "auf einer Handseite"; }
    else if (excludedWhy(e, config)) { status = "excluded"; why = excludedWhy(e, config); }
    else if (e.platform === "home_rhythm" && config.home_rhythm !== false && Object.keys(hrMap).length) {
      why = "Home Rhythm (zeigt seine Karten selbst)";
    }
    else if (SYSTEM_DOMAINS.has(e.domain)) { status = "system"; why = "System (" + e.domain + ")"; }
    else if (ignoredWhy(e, config, ctx)) { status = "ignored"; why = ignoredWhy(e, config, ctx); }
    else if (!e.area_id && ["unavailable", "unknown"].includes(e.state) && !STATELESS_DOMAINS.has(e.domain)) {
      status = "missing"; why = "verwaist (nicht verfügbar oder unbekannt, kein Bereich)"; e = { ...e, orphan: true };
    }
    else if (detailWhy(e, config)) { status = "detail"; why = detailWhy(e, config); }
    else if (!e.area_id) { status = "missing"; why = "kein Bereich"; }
    else if (offIds.has(e.area_id)) { status = "ignored"; why = "Raum ist ausgeschaltet"; }
    else if (!e.floor_id && !info) { status = "missing"; why = "Bereich ohne Etage"; }
    else if (!info) { status = "missing"; why = "Etage nicht im Dashboard"; }
    else if (info.area.hand) { status = "missing"; why = `Raum „${info.area.name}“ ist eine Handseite, Entität fehlt dort`; }
    else { status = "missing"; why = `kein Baustein passt (${e.domain}${e.device_class ? " · " + e.device_class : ""})`; }
    out.push({ ...e, status, why });
  }
  return out;
}

class HomeCockpitUnassignedViewStrategy extends HTMLElement {
  static async generate(config, hass) {
    const parent = config.parent || {};
    const all = await explainAll(parent, hass);
    const missing = all.filter((e) => e.status === "missing");
    const nSys = all.filter((e) => e.status === "system").length, nIgn = all.filter((e) => e.status === "ignored").length;
    const nDet = all.filter((e) => e.status === "detail").length;
    // Nach Grund gruppieren, damit man gezielt aufräumen kann
    const groups = {};
    missing.forEach((e) => (groups[e.why] = groups[e.why] || []).push(e));
    const MAX = 150;
    const sections = Object.entries(groups)
      .sort((a, b) => (b[1][0].orphan ? 1 : 0) - (a[1][0].orphan ? 1 : 0) || b[1].length - a[1].length)
      .map(([why, list]) => ({ type: "grid", cards: [
        { type: "heading", heading: `${why} (${list.length})`, heading_style: "subtitle" },
        { type: "entities", entities: list.slice(0, MAX).map((e) => ({ entity: e.entity_id, secondary_info: "entity-id" })) },
        ...(list.length > MAX ? [{ type: "markdown", content: `… und ${list.length - MAX} weitere` }] : []),
      ] }));
    return { type: "sections", max_columns: 3, sections: [
      { type: "grid", column_span: 3, cards: [{ type: "heading", heading_style: "title",
        heading: missing.length ? `Nicht zugeordnet (${missing.length})` : "Alles ist zugeordnet ✓" }] },
      ...sections,
      ...(nSys || nIgn || nDet ? [{ type: "grid", column_span: 3, cards: [{ type: "markdown",
        content: `Nicht gezählt: ${nSys} System-Entitäten (Personen, Automationen, Updates …)${nDet ? ` · ${nDet} Gerätedetails (Zählerstände, Strom/Spannung, Einstellungen)` : ""}${nIgn ? ` · ${nIgn} ignoriert (Regeln im Editor unter „Nicht zugeordnet“)` : ""}` }] }] : []),
    ] };
  }
}

// ===========================================================================
// EDITOR – Ansicht „⚙ HomeCockpit“ (nur für Admins)
// ===========================================================================
//
// Bearbeitet den „Bauplan“ (= die Strategie-Konfiguration dieses Dashboards) und speichert ihn
// über den HA-Websocket `lovelace/config/save`. Vorher wird die alte Fassung im Browser gesichert
// (localStorage), damit „Rückgängig“ möglich ist.
//
// Sicherheit: Alle Texte aus HA (Namen, IDs, Konfiguration) werden vor der Ausgabe escaped.
// Es werden keine externen Dateien geladen und keine Daten nach außen geschickt.

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const listText = (v) => asList(v).join(", ");
/** „light, switch“ → ["light","switch"], „light“ → "light", „“ → undefined */
const parseList = (t) => {
  const a = String(t || "").split(",").map((x) => x.trim()).filter(Boolean);
  return a.length === 0 ? undefined : a.length === 1 ? a[0] : a;
};

// Kurze Auswahl häufiger Symbole (Ersatz, falls die HA-Symbolsuche nicht ladbar ist)
const ICON_CHOICES = ["mdi:home", "mdi:home-outline", "mdi:home-floor-0", "mdi:home-floor-1", "mdi:home-floor-2", "mdi:home-floor-negative-1", "mdi:home-roof", "mdi:stairs", "mdi:sofa", "mdi:bed", "mdi:bed-king", "mdi:silverware-fork-knife", "mdi:countertop", "mdi:fridge", "mdi:shower", "mdi:shower-head", "mdi:toilet", "mdi:paper-roll", "mdi:wardrobe", "mdi:desk", "mdi:account", "mdi:account-child", "mdi:door", "mdi:door-open", "mdi:garage", "mdi:car", "mdi:gate", "mdi:fence", "mdi:flower", "mdi:tree", "mdi:sprout", "mdi:water", "mdi:sprinkler", "mdi:table-furniture", "mdi:balcony", "mdi:radiator", "mdi:thermostat", "mdi:thermometer", "mdi:water-percent", "mdi:fire", "mdi:snowflake", "mdi:fan", "mdi:air-conditioner", "mdi:lightbulb", "mdi:lightbulb-group", "mdi:lamp", "mdi:ceiling-light", "mdi:led-strip", "mdi:power-socket-de", "mdi:power-plug", "mdi:flash", "mdi:lightning-bolt", "mdi:solar-power", "mdi:battery-50", "mdi:battery-charging", "mdi:meter-electric", "mdi:meter-gas", "mdi:gas-burner", "mdi:water-boiler", "mdi:washing-machine", "mdi:tumble-dryer", "mdi:dishwasher", "mdi:television", "mdi:speaker", "mdi:music", "mdi:radio", "mdi:cctv", "mdi:camera", "mdi:bell", "mdi:doorbell", "mdi:lock", "mdi:shield-home", "mdi:alarm-light", "mdi:window-shutter", "mdi:blinds", "mdi:window-open-variant", "mdi:web", "mdi:wifi", "mdi:router-network", "mdi:lan", "mdi:server", "mdi:trash-can", "mdi:recycle", "mdi:calendar", "mdi:weather-partly-cloudy", "mdi:weather-rainy", "mdi:chart-line", "mdi:chart-bar", "mdi:information", "mdi:cog", "mdi:dots-horizontal", "mdi:view-dashboard"];

const CRITERIA = [
  ["domain", "Domäne", "light, switch, cover, climate …"],
  ["device_class", "Geräteklasse", "temperature, window, power …"],
  ["label", "Label", "Name oder ID"],
  ["area", "Bereich", "Name oder ID"],
  ["floor", "Etage", "Name oder ID"],
  ["name_contains", "Stichwort", "Teilwort in Name/ID"],
  ["integration", "Integration", "z. B. shelly, netatmo"],
];
const CARD_KINDS = [
  ["tile", "Kachel (je Gerät)"],
  ["entities", "Liste (eine Karte für alle)"],
  ["thermostat", "Thermostat (je Gerät)"],
  ["graph", "Verlauf (je Gerät)"],
  ["home-rhythm", "Home-Rhythm-Raumkarte"],
];

const EDITOR_CSS = `
:host{display:block;--hc-acc:var(--primary-color,#0b5cad);--hc-line:var(--divider-color,#e0e0e0);--hc-sub:var(--secondary-text-color,#666);
  --hc-card:var(--card-background-color,#fff);--hc-text:var(--primary-text-color,#212121);--hc-soft:var(--secondary-background-color,#f3f4f6);
  color:var(--hc-text);font-family:var(--paper-font-body1_-_font-family,Roboto,system-ui,sans-serif);font-size:14px}
*{box-sizing:border-box}
.bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;padding:10px 16px;background:var(--hc-card);border-bottom:1px solid var(--hc-line);position:sticky;top:0;z-index:2}
.bar h1{font-size:17px;margin:0;font-weight:600;line-height:0}
.hclogo{height:30px;width:auto;display:block;color:var(--primary-text-color,#000)}
.bar .sp{flex:1}
.wrap{display:flex;flex-wrap:wrap;gap:14px;padding:14px;align-items:flex-start}
.col{background:var(--hc-card);border:1px solid var(--hc-line);border-radius:14px;padding:14px}
.tree{flex:1 1 240px;max-width:290px}
.main{flex:999 1 420px;min-width:0;display:flex;flex-direction:column;gap:14px}
.prev{flex:1 1 330px;max-width:440px;display:flex;flex-direction:column;gap:10px}
.lbl{font-size:11px;font-weight:600;color:var(--hc-sub);text-transform:uppercase;letter-spacing:.05em}
.small{font-size:12px;color:var(--hc-sub)}
.ti{display:flex;align-items:center;gap:8px;width:100%;border:0;background:none;color:inherit;font:inherit;text-align:left;padding:7px 9px;border-radius:8px;cursor:pointer;min-height:36px}
.ti:hover{background:var(--hc-soft)} .ti.on{background:color-mix(in srgb,var(--hc-acc) 14%,transparent)}
.ti .dot{width:9px;height:9px;border-radius:3px;flex:none;background:var(--hc-acc)} .ti .dot.fix{background:#b7791f}
.ti .grow{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.grp{display:flex;align-items:center;gap:6px;padding:12px 9px 4px;font-weight:600;font-size:13px}
.ind{padding-left:22px}
button.b{border:1px solid var(--hc-line);background:var(--hc-card);color:var(--hc-text);border-radius:10px;padding:7px 12px;font:inherit;font-size:13px;cursor:pointer;min-height:36px}
button.b:hover{border-color:var(--hc-sub)} button.pri{background:var(--hc-acc);border-color:var(--hc-acc);color:var(--text-primary-color,#fff)}
button.b:disabled{opacity:.45;cursor:default} button.danger{color:var(--error-color,#c62828)}
button.mini{min-height:28px;padding:3px 8px;font-size:12px}
input,select,textarea{font:inherit;color:var(--hc-text);background:var(--hc-card);border:1px solid var(--hc-line);border-radius:9px;padding:7px 10px;min-height:36px;width:100%}
textarea{min-height:80px;font-family:ui-monospace,Menlo,monospace;font-size:12px}
.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.row > label{min-width:110px;color:var(--hc-sub);font-size:13px}
.row > input,.row > select{flex:1 1 200px;width:auto}
.rg{border:1px dashed var(--hc-line);border-radius:12px;padding:10px;display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px;position:relative}
.rg.not{border-color:color-mix(in srgb,var(--error-color,#c62828) 40%,transparent);background:color-mix(in srgb,var(--error-color,#c62828) 4%,transparent)}
.rg label{font-size:11px;color:var(--hc-sub);display:block;margin-bottom:2px}
.rg .x{position:absolute;top:4px;right:6px}
.or{font-size:11px;font-weight:600;color:var(--hc-sub);margin:6px 2px}
.hint{border-radius:10px;padding:10px 12px;font-size:13px;background:color-mix(in srgb,var(--hc-acc) 9%,transparent)}
.warn{background:color-mix(in srgb,#f5a623 16%,transparent)}
.hit{display:flex;align-items:center;gap:8px;padding:6px 0;border-top:1px solid var(--hc-line);font-size:13px}
.hit input{width:18px;height:18px;min-height:0;flex:none}
.hit .id{font-family:ui-monospace,Menlo,monospace;font-size:11px;color:var(--hc-sub);margin-left:auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:50%}
.off{color:var(--hc-sub);text-decoration:line-through}
.pv{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:8px}
.pv > *{grid-column:span 12;min-width:0}
.pv > .half{grid-column:span 6}
.pvwrap{position:relative;cursor:pointer;border-radius:12px;outline:2px solid transparent}
.pvwrap.sel{outline-color:var(--hc-acc)}
.pvwrap .shield{position:absolute;inset:0;z-index:1}
pre{margin:0;white-space:pre-wrap;word-break:break-word;font-size:12px;font-family:ui-monospace,Menlo,monospace;background:var(--hc-soft);padding:10px;border-radius:10px;max-height:480px;overflow:auto}
table{border-collapse:collapse;width:100%} td,th{padding:6px;border-top:1px solid var(--hc-line);text-align:left;font-size:13px;vertical-align:middle}
.status{font-size:13px;color:var(--hc-sub)}
.chip{display:inline-flex;align-items:center;padding:3px 9px;border-radius:999px;border:1px solid var(--hc-line);font-size:12px}
@media (max-width:1100px){.prev{max-width:none}.tree{max-width:none}}
.icongrid[hidden]{display:none!important}
`;

class HomeCockpitEditor extends HTMLElement {
  setConfig(c) { this._cardCfg = c || {}; }
  getCardSize() { return 20; }

  set hass(h) {
    const first = !this._hass;
    this._hass = h;
    if (first) this._init();
    else {
      (this._pvEls || []).forEach((el) => { try { el.hass = h; } catch (e) { /* Karte ohne hass */ } });
      if (this._design && this._design.active) this._design.setHass(h);
    }
  }
  connectedCallback() { if (this._norm) this._openFromHash(); }

  /** „…/homecockpit#gestalten=<pfad>“ öffnet direkt den Gestalten-Modus dieser festen Seite. */
  _openFromHash() {
    if (!location.hash.startsWith(DESIGN_HASH)) return;
    let p = location.hash.slice(DESIGN_HASH.length); try { p = decodeURIComponent(p); } catch (e) { /* Pfad so nehmen, wie er ist */ }
    history.replaceState(history.state, "", location.pathname);
    this._openDesign(p);
  }
  _openDesign(path) {
    if (!this._design) this._design = new HomeCockpitDesign(this);
    if (!this._design.start(path)) this._status("Noch keine Seite zum Gestalten vorhanden.");
  }

  /** URL-Pfad dieses Dashboards: /mein-dashboard/… → "mein-dashboard", /lovelace/… → null */
  get _urlPath() {
    const seg = (location.pathname.split("/")[1] || "lovelace");
    return seg === "lovelace" ? null : seg;
  }

  async _init() {
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `<style>${EDITOR_CSS}${DESIGN_CSS}${AUTO_CSS}${LABEL_CSS}${TOOL_CSS}</style><div id="root"><div class="wrap"><div class="col">HomeCockpit-Editor lädt …</div></div></div>`;
    this._root = this.shadowRoot.getElementById("root");
    this._sel = { kind: "room", side: "left", i: 0 };
    this._pvEls = [];
    this._sampleArea = null;
    try {
      const conf = await this._hass.callWS({ type: "lovelace/config", url_path: this._urlPath });
      if (!conf || !conf.strategy || conf.strategy.type !== "custom:home-cockpit") {
        this._fatal("Dieses Dashboard nutzt nicht die HomeCockpit-Strategie – der Editor kann hier nichts speichern.");
        return;
      }
      this._orig = clone(conf.strategy);
      this._cfg = clone(conf.strategy);
    } catch (err) {
      this._fatal("Dashboard-Konfiguration nicht lesbar: " + (err && err.message ? err.message : err));
      return;
    }
    if (!this._cfg.room) this._cfg.room = clone(DEFAULT_ROOM); // Standard sichtbar und bearbeitbar machen
    this._cfg.templates = this._cfg.templates || {};
    this._cfg.pages = asList(this._cfg.pages);
    this._ctx = { hass: this._hass, labels: await loadLabels(this._hass) };
    this._dirty = false;
    this._norm = clone(this._cfg); // Vergleichsstand für „ungespeichert“ im Gestalten-Modus
    this._shell();
    this._renderAll();
    this._checkVersion();
    this._openFromHash();
  }

  /**
   * Vergleicht die geladene Version mit der Datei, die HA ausliefert.
   * Unterschied = Browser/App hat eine alte Datei zwischengespeichert. Fragt NICHT im Internet nach.
   */
  async _checkVersion() {
    try {
      const res = await this._hass.callWS({ type: "lovelace/resources" });
      const r = asList(res).find((x) => /home-cockpit-strategy\.js/.test(x.url || ""));
      if (!r) return;
      const url = r.url + (r.url.includes("?") ? "&" : "?") + "_hc=" + Date.now();
      const txt = await (await fetch(url, { cache: "no-store" })).text();
      const m = txt.match(/const VERSION = "([^"]+)"/);
      if (!m || m[1] === VERSION) return;
      const bar = this._root.querySelector(".bar");
      bar.insertAdjacentHTML("afterend", `<div class="hint warn" style="margin:10px 14px 0">
        <b>Auf deinem HA liegt Version ${esc(m[1])}, geladen ist aber noch ${esc(VERSION)}.</b>
        Der Browser bzw. die App benutzt eine zwischengespeicherte Datei. Abhilfe: HA-App → Einstellungen → Companion App → Fehlerbehebung →
        „Frontend-Cache zurücksetzen“ (Safari: Website-Daten der HA-Adresse löschen), App/Tab ganz schließen und neu öffnen.
        Ressource: <code>${esc(r.url)}</code></div>`);
    } catch (e) { /* ohne Admin-Rechte oder offline: keine Prüfung */ }
  }

  _fatal(msg) { this._root.innerHTML = `<div class="wrap"><div class="col"><b>HomeCockpit</b><p>${esc(msg)}</p></div></div>`; }

  _backupKey() { return "homecockpit-backup-" + (this._urlPath || "lovelace"); }

  _shell() {
    let hasBackup = false;
    try { hasBackup = !!localStorage.getItem(this._backupKey()); } catch (e) { /* kein Speicher */ }
    this._root.innerHTML = `
      <div class="bar">
        <h1>${LOGO}</h1><span class="small">Bauplan dieses Dashboards · v${VERSION}</span>
        <span class="sp"></span>
        <span class="status" id="status"></span>
        <button class="b" data-act="design" title="Feste Seiten direkt auf der Seite bearbeiten">Gestalten</button>
        <button class="b" data-act="undo" ${hasBackup ? "" : "disabled"} title="Letzte gespeicherte Fassung zurückholen">Rückgängig</button>
        <button class="b pri" data-act="save" id="save" disabled>Speichern</button>
      </div>
      <div class="wrap">
        <div class="col tree" id="tree"></div>
        <div class="col main" id="main"></div>
        <div class="col prev" id="prev"></div>
      </div>`;
    this._root.addEventListener("click", (ev) => this._onClick(ev));
    this._root.addEventListener("input", (ev) => this._onInput(ev));
    this._root.addEventListener("change", (ev) => this._onChange(ev));
  }

  _setDirty() {
    if (this._design && this._design.active) { this._design.fromEditor(); return; }
    this._dirty = true;
    const b = this._root.querySelector("#save"); if (b) b.disabled = false;
    this._status("Ungespeicherte Änderungen");
  }
  _status(t) {
    const s = this._root.querySelector("#status"); if (s) s.textContent = t;
    if (this._design && this._design.active) this._design.toast(t);
  }

  // ------------------------------------------------------------------ Auswahl
  _block() {
    const s = this._sel, c = this._cfg;
    if (s.kind === "room") return asList(c.room[s.side])[s.i];
    if (s.kind === "pblock") return asList((c.pages[s.p] || {}).blocks)[s.i];
    if (s.kind === "hcard") { const card = this._hcard(); return card && card.type === BLOCK_CARD ? card.block : null; }
    return null;
  }

  // ---- feste Seiten: Behälter = Abschnitte (sections) oder eine Kartenliste (masonry)
  _hview(s = this._sel) { return asList(this._cfg[s.key])[s.v]; }
  _containers(v) {
    if (!v || v.link) return [];
    if (Array.isArray(v.sections)) return v.sections;
    v.cards = asList(v.cards);
    return [v];
  }
  _hcard(s = this._sel) {
    const v = this._hview(s); if (!v) return null;
    const c = this._containers(v)[s.sec]; return c ? asList(c.cards)[s.c] : null;
  }
  _cardLabel(card) {
    if (!card) return "—";
    if (card.type === BLOCK_CARD) return (card.block && card.block.name) || "Baustein";
    const st = this._hass.states[card.entity] || {};
    return card.name || card.title || card.heading || (st.attributes && st.attributes.friendly_name) || card.entity
      || (card.type || "Karte").replace("custom:", "");
  }
  _blockList() {
    const s = this._sel, c = this._cfg;
    if (s.kind === "room") return c.room[s.side];
    if (s.kind === "pblock") return c.pages[s.p].blocks;
    return null;
  }

  _renderAll() { this._renderTree(); this._renderMain(); this._renderPreview(); }

  // ------------------------------------------------------------------ Gliederung
  _renderTree() {
    const c = this._cfg, s = this._sel;
    const on = (k, extra = {}) => s.kind === k && Object.entries(extra).every(([a, b]) => s[a] === b) ? " on" : "";
    const item = (label, act, data, cls, dot = "") =>
      `<button class="ti${cls}" data-act="${act}" ${data}>${dot}<span class="grow">${esc(label)}</span></button>`;
    const blk = (b, kind, data, sel) => item(b.name || "(ohne Name)", "sel", `data-kind="${kind}" ${data}`, " ind" + sel,
      `<span class="dot"></span>`) ;
    let h = `<div class="lbl">Gliederung</div>`;
    h += `<div class="grp">Feste Seiten</div>`;
    h += item(`Übersicht & Reihenfolge`, "sel", `data-kind="hand"`, " ind" + on("hand"), `<span class="dot fix"></span>`);
    for (const key of ["views_before", "views_after"]) {
      asList(c[key]).forEach((v, vi) => {
        const isOn = (s.kind === "hpage" || s.kind === "hcard") && s.key === key && s.v === vi;
        h += item((v.link ? "🔗 " : "") + (v.title || v.path || "Seite"), "sel", `data-kind="hpage" data-key="${key}" data-v="${vi}"`, " ind" + (isOn ? " on" : ""), `<span class="dot fix"></span>`);
      });
    }
    h += `<div class="grp">↻ Etage <span class="small">je Etage</span></div>`;
    h += item("Etagen & Raumknöpfe", "sel", `data-kind="floors"`, " ind" + on("floors"), `<span class="dot"></span>`);
    h += `<div class="grp">↻ Raum <span class="small">je Bereich</span></div>`;
    for (const side of ["left", "right"]) {
      h += `<div class="small ind" style="padding:4px 9px">${side === "left" ? "Linke Spalte" : "Rechte Spalte"}</div>`;
      asList(c.room[side]).forEach((b, i) => { h += blk(b, "room", `data-side="${side}" data-i="${i}"`, on("room", { side, i })); });
      h += `<div class="ind" style="padding:2px 9px 6px"><button class="b mini" data-act="addRoomBlock" data-side="${side}">+ Baustein</button></div>`;
    }
    h += `<div class="grp">Eigene Seiten</div>`;
    c.pages.forEach((pg, p) => {
      h += item(`Seite „${pg.title}“`, "sel", `data-kind="page" data-p="${p}"`, on("page", { p }), `<span class="dot"></span>`);
      asList(pg.blocks).forEach((b, i) => { h += blk(b, "pblock", `data-p="${p}" data-i="${i}"`, on("pblock", { p, i })); });
      h += `<div class="ind" style="padding:2px 9px 6px"><button class="b mini" data-act="addPageBlock" data-p="${p}">+ Baustein</button></div>`;
    });
    h += `<div style="padding:2px 9px 6px"><button class="b mini" data-act="addPage">+ Seite</button></div>`;
    h += `<div class="grp">Werkzeuge</div>`;
    h += item(`Kartenvorlagen (${Object.keys(c.templates).length})`, "sel", `data-kind="templates"`, on("templates"));
    h += item("Aus Bestand übernehmen", "sel", `data-kind="import"`, on("import"));
    h += item("Nicht zugeordnet", "sel", `data-kind="unassigned"`, on("unassigned"));
    h += item("Bauplan ansehen", "sel", `data-kind="raw"`, on("raw"));
    this._root.querySelector("#tree").innerHTML = h;
  }

  // ------------------------------------------------------------------ Mitte
  _renderMain() {
    const m = this._root.querySelector("#main");
    const k = this._sel.kind;
    if (k === "room" || k === "pblock") m.innerHTML = this._blockForm();
    else if (k === "page") m.innerHTML = this._pageForm();
    else if (k === "floors") m.innerHTML = this._floorForm();
    else if (k === "hand") m.innerHTML = this._handForm();
    else if (k === "hpage") m.innerHTML = this._hpageForm();
    else if (k === "hcard") {
      const card = this._hcard();
      if (card && card.type === BLOCK_CARD) m.innerHTML = this._blockForm();
      else { m.innerHTML = this._hcardForm(); this._mountCardEditor(); }
    }
    else if (k === "templates") m.innerHTML = this._templatesForm();
    else if (k === "import") { m.innerHTML = `<div class="lbl">Aus Bestand übernehmen</div><div>Lade Dashboards …</div>`; this._importForm(m); }
    else if (k === "unassigned") { m.innerHTML = `<div class="lbl">Nicht zugeordnet</div><div>Berechne …</div>`; this._unassignedForm(m); }
    else if (k === "raw") m.innerHTML = this._rawForm();
    if (m.querySelector(".iconslot")) this._upgradeIconPickers();
  }

  _ruleGroups(b, key) {
    const groups = asList(b[key]);
    const isNot = key === "not";
    let h = "";
    groups.forEach((g, gi) => {
      if (gi > 0) h += `<div class="or">${isNot ? "ODER NICHT" : "ODER"}</div>`;
      h += `<div class="rg${isNot ? " not" : ""}"><button class="b mini x" data-act="delGroup" data-key="${key}" data-g="${gi}" aria-label="Gruppe entfernen">✕</button>`;
      for (const [f, lab, ph] of CRITERIA) {
        h += `<div><label for="f-${key}-${gi}-${f}">${lab}</label><input id="f-${key}-${gi}-${f}" data-field="${key}.${gi}.${f}" value="${esc(listText(g[f]))}" placeholder="${esc(ph)}" list="dl-${f}"></div>`;
      }
      h += `</div>`;
    });
    return h;
  }

  _datalists() {
    const ents = collectEntities(this._hass);
    const uniq = (a) => [...new Set(a.filter(Boolean))].sort();
    const opts = (a) => a.map((x) => `<option value="${esc(x)}"></option>`).join("");
    const labels = Object.entries(this._ctx.labels).filter(([k, v]) => k !== v.toLowerCase() || true).map(([, v]) => v);
    return `<datalist id="dl-domain">${opts(uniq(ents.map((e) => e.domain)))}</datalist>
      <datalist id="dl-device_class">${opts(uniq(ents.map((e) => e.device_class)))}</datalist>
      <datalist id="dl-label">${opts(uniq(labels))}</datalist>
      <datalist id="dl-area">${opts(uniq(Object.values(this._hass.areas || {}).map((a) => a.name)))}</datalist>
      <datalist id="dl-floor">${opts(uniq(Object.values(this._hass.floors || {}).map((f) => f.name)))}</datalist>
      <datalist id="dl-integration">${opts(uniq(ents.map((e) => e.platform)))}</datalist>
      <datalist id="dl-name_contains"></datalist>`;
  }

  _blockForm() {
    const b = this._block();
    if (!b) return `<div>Kein Baustein gewählt.</div>`;
    const s = this._sel, isRoom = s.kind === "room";
    const tplOpts = Object.entries(this._cfg.templates).map(([id, t]) =>
      `<option value="template:${esc(id)}" ${b.card === "template" && b.template === id ? "selected" : ""}>Vorlage: ${esc(t.label)}</option>`).join("");
    const kindOpts = CARD_KINDS.map(([v, l]) => `<option value="${v}" ${(b.card || "tile") === v ? "selected" : ""}>${l}</option>`).join("");
    const isHand = s.kind === "hcard";
    const where = isRoom ? `Raumseite (je Bereich) · ${s.side === "left" ? "linke" : "rechte"} Spalte`
      : isHand ? `Feste Seite „${esc((this._hview() || {}).title || "")}“ · automatischer Baustein` : `Seite „${esc(this._cfg.pages[s.p].title)}“`;
    return `${this._datalists()}
      <div class="row" style="justify-content:space-between">
        <div class="fhead"><div class="small">${where}</div><div style="font-size:20px;font-weight:700">${esc(b.name || "(ohne Name)")}</div></div>
        <div class="row">
          ${isHand ? `<button class="b mini" data-act="hpageBack">← zur Seite</button>
          <button class="b mini" data-act="hcardMove" data-d="-1" aria-label="nach oben">↑</button>
          <button class="b mini" data-act="hcardMove" data-d="1" aria-label="nach unten">↓</button>
          <button class="b mini danger" data-act="hcardDel">Entfernen</button>` : `
          <button class="b mini" data-act="moveBlock" data-d="-1" aria-label="nach oben">↑</button>
          <button class="b mini" data-act="moveBlock" data-d="1" aria-label="nach unten">↓</button>
          ${isRoom ? `<button class="b mini" data-act="switchSide">Spalte wechseln</button>` : ""}
          <button class="b mini danger" data-act="delBlock">Entfernen</button>`}
        </div>
      </div>
      <div class="hint">${isRoom
        ? "Gilt für <b>jeden Raum</b>: der Bereich wird automatisch eingesetzt. Der erste passende Baustein bekommt ein Gerät – rechte Spalte zuerst."
        : "Gilt für <b>alle Geräte im Haus</b>, auf die die Regel passt. Für einen Bereich: Kriterium „Bereich“ setzen."}</div>
      <div class="row"><label for="b-name">Name</label><input id="b-name" data-field="name" value="${esc(b.name || "")}"></div>
      <div class="row"><label for="b-card">Karte</label><select id="b-card" data-field="cardsel">${kindOpts}${tplOpts}</select>
        <button class="b" data-act="pickTemplate">Karte aus Dashboard als Vorlage …</button></div>
      <div class="ruleold"><div class="lbl" style="margin-bottom:6px">Für alle Geräte mit …</div>
        ${this._ruleGroups(b, "any") || `<div class="small">Keine Regel – passt auf alles${isRoom ? " im Raum" : ""}.</div>`}
        <div class="row" style="margin-top:8px"><button class="b mini" data-act="addGroup" data-key="any">+ ODER-Gruppe</button></div>
        <div class="small" style="margin-top:4px">In einer Gruppe gilt UND, mehrere Werte mit Komma = einer davon.</div>
      </div>
      <div class="ruleold"><div class="lbl" style="margin-bottom:6px">Nicht …</div>
        ${this._ruleGroups(b, "not")}
        <div class="row" style="margin-top:8px"><button class="b mini" data-act="addGroup" data-key="not">+ Ausschluss</button>
        <span class="small">In HA ausgeblendete und Diagnose-Entitäten sind immer draußen.</span></div>
      </div>
      <div><div class="lbl" style="margin-bottom:6px">Darstellung</div>
        <div class="row"><label for="b-limit">Höchstens</label><input id="b-limit" type="number" min="0" data-field="limit" value="${esc(b.limit || "")}" placeholder="alle"></div>
        <div class="row"><label for="b-vis">Nur sichtbar wenn</label><input id="b-vis" data-field="visible_state" value="${esc(b.visible_state ?? "")}" placeholder="z. B. on – live, ohne Neuladen"></div>
        <div class="row"><label><input type="checkbox" data-field="heading" ${b.heading === false ? "" : "checked"} style="width:auto;min-height:0"> Überschrift „${esc(b.name || "")}“ zeigen</label></div>
        ${isRoom ? `<div class="row"><label><input type="checkbox" data-field="shared" ${b.shared ? "checked" : ""} style="width:auto;min-height:0"> Geräte nicht „verbrauchen“ (dürfen zusätzlich in anderen Bausteinen stehen)</label></div>` : `
        <div class="row"><label><input type="checkbox" data-field="group_by" ${b.group_by === "area" ? "checked" : ""} style="width:auto;min-height:0"> nach Bereichen gruppieren (je Raum ein Abschnitt)</label></div>`}
      </div>
      <div id="tplpick"></div>`;
  }

  _pageForm() {
    const pg = this._cfg.pages[this._sel.p];
    return `<div class="row pghead" style="justify-content:space-between"><div><div class="small">Eigene Seite</div>
        <div style="font-size:20px;font-weight:700">${esc(pg.title)}</div></div>
        <button class="b mini danger" data-act="delPage">Seite entfernen</button></div>
      <div class="hint">Eine Seite aus Bausteinen – z. B. „Heizung“ mit allen Thermostaten nach Räumen, „Garten“ mit Bewässerung und Bodenfeuchte.</div>
      <div class="row"><label for="p-title">Titel</label><input id="p-title" data-pfield="title" value="${esc(pg.title)}"></div>
      <div class="row"><label for="p-path">Pfad</label><input id="p-path" data-pfield="path" value="${esc(pg.path || "")}" placeholder="${esc(slug(pg.title))}"></div>
      ${this._iconField("pfield", pg.icon)}
      <div class="row"><label for="p-pos">Position</label><select id="p-pos" data-pfield="position">
        <option value="" ${pg.position !== "end" ? "selected" : ""}>nach den Etagen</option>
        <option value="end" ${pg.position === "end" ? "selected" : ""}>ganz hinten</option></select></div>
      <div class="row"><label><input type="checkbox" data-pfield="subview" ${pg.subview ? "checked" : ""} style="width:auto;min-height:0"> Unterseite (kein Tab, nur über Knopf erreichbar)</label></div>
      <div class="small">Hat eine eigene Seite denselben Pfad, entferne eine von beiden, sonst gibt es ihn doppelt.</div>`;
  }

  _floorForm() {
    const c = this._cfg;
    const pathsText = Object.entries(c.paths || {}).map(([k, v]) => `${k} = ${v}`).join("\n");
    const chk = (f, label, def = true) => `<div class="row"><label><input type="checkbox" data-cfield="${f}" ${(c[f] ?? def) ? "checked" : ""} style="width:auto;min-height:0"> ${label}</label></div>`;
    return `${this._datalists()}<div><div class="small">Generator „je Etage“</div><div style="font-size:20px;font-weight:700">Etagen & Raumknöpfe</div></div>
      <div class="hint">Je Etage entsteht eine Unterseite mit einem Knopf je Raum (Räume aus Home Rhythm: dessen Raumknopf; sonst Heizung, dann Temperatur). Jeder Raum bekommt seine Raumseite aus den Raum-Bausteinen.</div>
      <div class="row"><label for="c-floors">Etagen</label><input id="c-floors" data-cfield="floors" value="${esc(listText(c.floors))}" placeholder="alle, nach Ebene sortiert" list="dl-floor"></div>
      <div class="row"><label for="c-out">Außen-Bereiche</label><input id="c-out" data-cfield="outside.areas" value="${esc(listText((c.outside || {}).areas))}" placeholder="z. B. Garten, Einfahrt (Bereiche ohne Etage)"></div>
      <div class="row"><label for="c-outn">Name dafür</label><input id="c-outn" data-cfield="outside.name" value="${esc((c.outside || {}).name || "")}" placeholder="Außen"></div>
      <div class="row"><label for="c-order">Raum-Reihenfolge</label><input id="c-order" data-cfield="area_order" value="${esc(listText(c.area_order))}" placeholder="sonst alphabetisch"></div>
      <div class="row"><label for="c-home">Startseite (Pfad)</label><input id="c-home" data-cfield="home_path" value="${esc(c.home_path || "")}" placeholder="Pfad der ersten Handseite"></div>
      <div class="row"><label for="c-dash">Dashboard-URL</label><input id="c-dash" data-cfield="dashboard_path" value="${esc(c.dashboard_path || "")}" placeholder="/${esc(this._urlPath || "lovelace")}"></div>
      <div class="row"><label for="c-cols">Spalten</label><input id="c-cols" type="number" min="1" max="4" data-cfield="max_columns" value="${esc(c.max_columns || 2)}"></div>
      ${chk("shorten_names", "Bereichsnamen im Gerätenamen weglassen")}
      ${chk("floor_openings", "auf der Etage „Offen“ zeigen (nur solange etwas offen ist)")}
      ${chk("unassigned_view", "Seite „Nicht zugeordnet“ anhängen (ohne Reiter: Verweis unten auf der Startseite, nur für Admins)")}
      ${chk("design_button", "Knopf „Gestalten“ auf den Seiten zeigen (nur für Admins)")}
      ${chk("home_rhythm", "Home Rhythm nutzen: Raumknopf und Raumkarte von Home Rhythm, Verlauf vom Raumfühler (für Räume, die Home Rhythm kennt)")}
      <div><label for="c-paths" class="small">Eigene Pfade (eine Zeile je „Name = pfad“, damit alte Knöpfe weiter funktionieren)</label>
        <textarea id="c-paths" data-cfield="paths">${esc(pathsText)}</textarea></div>`;
  }

  _handForm() {
    const c = this._cfg;
    const rows = (key) => asList(c[key]).map((v, i) => `<tr><td>${esc(v.title || v.path)}</td><td class="small">/${esc(v.path || "")}${v.subview ? " · Unterseite" : ""}</td>
      <td style="white-space:nowrap"><button class="b mini" data-act="handMove" data-key="${key}" data-i="${i}">${key === "views_before" ? "nach hinten" : "nach vorne"}</button>
      <button class="b mini danger" data-act="handDel" data-key="${key}" data-i="${i}">entfernen</button></td></tr>`).join("");
    return `<div><div class="small">Feste Seiten</div><div style="font-size:20px;font-weight:700">Start & Handseiten</div></div>
      <div class="hint">Diese Seiten stehen genau so, wie du sie gebaut hast. Am besten nur für Einzelstücke (Startseite mit Uhr, Kamera, HomeLines). Alles mit „gleiche Karte für viele Geräte“ gehört in Bausteine. Bearbeiten: im alten Dashboard ändern und neu übernehmen.</div>
      <div class="lbl">Vorne</div><table>${rows("views_before") || `<tr><td class="small">keine</td></tr>`}</table>
      <div class="lbl">Hinten</div><table>${rows("views_after") || `<tr><td class="small">keine</td></tr>`}</table>`;
  }

  _hpageForm() {
    const v = this._hview(), s = this._sel;
    if (!v) return `<div>Seite nicht gefunden.</div>`;
    if (v.link) {
      return `<div class="row" style="justify-content:space-between"><div><div class="small">Verknüpfte Seite · ${s.key === "views_before" ? "vorne" : "hinten"}</div>
          <div style="font-size:20px;font-weight:700">🔗 ${esc(v.title || v.path)}</div></div>
          <button class="b mini danger" data-act="hpageDel">Seite entfernen</button></div>
        <div class="hint">Diese Seite wird bei jedem Öffnen <b>live</b> aus dem Dashboard <b>${esc(v.link.dashboard || "Übersicht")}</b> (Seite <code>${esc(v.link.path)}</code>) geholt. Ändern also dort – hier erscheint es automatisch. Pop-ups (#…) funktionieren weiter.</div>
        <div class="row"><label for="hp-t">Titel</label><input id="hp-t" data-hpfield="title" value="${esc(v.title || "")}"></div>
        <div class="row"><label for="hp-p">Pfad</label><input id="hp-p" data-hpfield="path" value="${esc(v.path || "")}"></div>
        ${this._iconField("hpfield", v.icon)}
        <div class="row"><label><input type="checkbox" data-hpfield="subview" ${v.subview ? "checked" : ""} style="width:auto;min-height:0"> Unterseite (kein Tab)</label></div>
        <div class="row"><button class="b" data-act="linkTest">Verknüpfung prüfen</button><button class="b" data-act="linkToCopy">In feste Seite umwandeln (Kopie zum Bearbeiten)</button></div>
        <div id="linkdiag"></div>`;
    }
    const conts = this._containers(v);
    const isSections = Array.isArray(v.sections);
    let rows = "";
    conts.forEach((ct, sec) => {
      rows += `<div class="row" style="justify-content:space-between;margin-top:8px"><div class="lbl">${isSections ? `Abschnitt ${sec + 1}` : "Karten"}</div>
        <div class="row"><button class="b mini" data-act="hcardAdd" data-sec="${sec}">+ Karte</button>
        ${isSections && !asList(ct.cards).length ? `<button class="b mini danger" data-act="hsecDel" data-sec="${sec}">Abschnitt löschen</button>` : ""}</div></div>`;
      asList(ct.cards).forEach((card, ci) => {
        const auto = card.type === BLOCK_CARD;
        rows += `<div class="hit"><span class="ti" style="padding:0;min-height:0;width:auto;flex:1;cursor:pointer" data-act="hcardSel" data-sec="${sec}" data-c="${ci}">
          <span class="dot${auto ? "" : " fix"}"></span><span class="grow"><b>${esc(this._cardLabel(card))}</b>
          <span class="small"> · ${auto ? "automatisch" : esc((card.type || "").replace("custom:", ""))}</span></span></span>
          <button class="b mini" data-act="hcardMoveAt" data-sec="${sec}" data-c="${ci}" data-d="-1" aria-label="nach oben">↑</button>
          <button class="b mini" data-act="hcardMoveAt" data-sec="${sec}" data-c="${ci}" data-d="1" aria-label="nach unten">↓</button>
          <button class="b mini" data-act="hcardSel" data-sec="${sec}" data-c="${ci}">Bearbeiten</button></div>`;
      });
    });
    return `<div class="row" style="justify-content:space-between"><div><div class="small">Feste Seite · ${s.key === "views_before" ? "vorne" : "hinten"}</div>
        <div style="font-size:20px;font-weight:700">${esc(v.title || v.path)}</div></div>
        <div class="row"><button class="b mini pri" data-act="design">Auf der Seite gestalten</button><button class="b mini danger" data-act="hpageDel">Seite entfernen</button></div></div>
      <div class="hint">Jede Karte dieser Seite. <b>Ocker</b> = feste Karte (genau so, wie du sie gebaut hast), <b>blau</b> = automatischer Baustein. Eine feste Karte kannst du mit „Automatisch machen“ für alle passenden Geräte verwenden.</div>
      <div class="row"><label for="hp-t">Titel</label><input id="hp-t" data-hpfield="title" value="${esc(v.title || "")}"></div>
      <div class="row"><label for="hp-p">Pfad</label><input id="hp-p" data-hpfield="path" value="${esc(v.path || "")}"></div>
      ${this._iconField("hpfield", v.icon)}
      <div class="row"><label><input type="checkbox" data-hpfield="subview" ${v.subview ? "checked" : ""} style="width:auto;min-height:0"> Unterseite (kein Tab)</label></div>
      ${rows || `<div class="small">Keine Karten.</div>`}
      ${isSections ? `<div class="row" style="margin-top:8px"><button class="b mini" data-act="hsecAdd">+ Abschnitt</button></div>` : ""}
      <div id="tplpick"></div>`;
  }

  _hcardForm() {
    const card = this._hcard(), v = this._hview();
    const canAuto = typeof card.entity === "string" || Array.isArray(card.entities);
    return `<div class="row" style="justify-content:space-between"><div><div class="small">Feste Seite „${esc(v.title || v.path)}“ · feste Karte</div>
        <div style="font-size:20px;font-weight:700">${esc(this._cardLabel(card))}</div></div>
        <div class="row">
          <button class="b mini" data-act="hpageBack">← zur Seite</button>
          <button class="b mini" data-act="hcardMove" data-d="-1" aria-label="nach oben">↑</button>
          <button class="b mini" data-act="hcardMove" data-d="1" aria-label="nach unten">↓</button>
          <button class="b mini" data-act="hcardDup">Duplizieren</button>
          <button class="b mini danger" data-act="hcardDel">Entfernen</button></div></div>
      ${canAuto ? `<div class="hint"><b>Automatisch machen:</b> Diese Karte – genau so konfiguriert – für alle Geräte verwenden, die zu einer Regel passen (z. B. alle Fenster, alle Thermostate mit Label „heizung“). Neue Geräte kommen dann von selbst dazu.
        <div class="row" style="margin-top:6px"><button class="b pri" data-act="hcardAuto">Automatisch machen</button></div></div>` : ""}
      <div class="lbl">Karte bearbeiten</div>
      <div id="cardedit"><div class="small">Karteneditor lädt …</div></div>`;
  }

  // ---- Symbol-Auswahl: HA-Symbolauswahl (mit Suche) wenn vorhanden, sonst eigene Liste mit Vorschau
  _iconField(kind, value) {
    return `<div class="row" style="align-items:flex-start"><label>Symbol</label>
      <div class="iconslot" data-kind="${kind}" style="flex:1 1 220px;min-width:0">
        <div class="row" style="flex-wrap:nowrap"><span class="iconpv" style="width:36px;height:36px;display:flex;align-items:center;justify-content:center;border:1px solid var(--hc-line);border-radius:9px;flex:none"><ha-icon icon="${esc(value || "mdi:help-circle-outline")}"></ha-icon></span>
        <input data-${kind}="icon" value="${esc(value || "")}" placeholder="mdi:home" style="flex:1"><button class="b mini" data-act="iconList">Auswahl</button></div>
        <div class="icongrid" hidden style="display:grid;grid-template-columns:repeat(auto-fill,minmax(44px,1fr));gap:6px;margin-top:8px;max-height:220px;overflow:auto"></div>
      </div></div>`;
  }
  async _upgradeIconPickers() {
    const slots = this._root.querySelectorAll(".iconslot");
    if (!slots.length) return;
    await this._loadHaEditors();
    if (!customElements.get("ha-icon-picker")) return; // eigene Liste bleibt
    slots.forEach((slot) => {
      const kind = slot.dataset.kind, input = slot.querySelector("input");
      const p = document.createElement("ha-icon-picker");
      p.hass = this._hass; p.value = input.value; p.label = "Symbol suchen";
      p.style.flex = "1";
      p.addEventListener("value-changed", (ev) => {
        ev.stopPropagation(); input.value = ev.detail.value || "";
        input.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
      });
      slot.innerHTML = ""; slot.appendChild(p); slot.appendChild(input); input.hidden = true;
    });
  }
  /** Lädt HA-Editor-Bausteine (Karteneditor, Symbolauswahl) über die Editoren von Stapel- und Kachelkarte. */
  async _loadHaEditors() {
    if (this._haEdLoaded) return this._haEdLoaded;
    this._haEdLoaded = (async () => {
      try {
        if (!window.loadCardHelpers) return;
        const h = await window.loadCardHelpers();
        for (const conf of [{ type: "vertical-stack", cards: [] }, { type: "entities", entities: [] }]) {
          await h.createCardElement(conf);
          // HA lädt seltene Karten erst bei Bedarf: warten, bis die Klasse wirklich da ist
          const tag = `hui-${conf.type}-card`, wait = new Promise((r) => setTimeout(r, 4000)); await Promise.race([customElements.whenDefined(tag), wait]);
          const cls = customElements.get(tag); if (cls && cls.getConfigElement) await cls.getConfigElement();
        }
        await Promise.race([customElements.whenDefined("hui-card-element-editor"), new Promise((r) => setTimeout(r, 3000))]);
      } catch (e) { console.warn(LOG, "HA-Editoren nicht ladbar", e); }
    })();
    return this._haEdLoaded;
  }

  /** Versucht den grafischen Karteneditor von HA; sonst Textfeld (JSON). */
  async _mountCardEditor() {
    const box = this._root.querySelector("#cardedit");
    const card = this._hcard();
    if (!box || !card) return;
    const token = (this._edToken = (this._edToken || 0) + 1);
    let ok = false;
    try {
      if (!customElements.get("hui-card-element-editor")) await this._loadHaEditors();
      if (token !== this._edToken) return;
      if (customElements.get("hui-card-element-editor")) {
        const ed = document.createElement("hui-card-element-editor");
        ed.hass = this._hass;
        ed.lovelace = { config: { views: [] }, editMode: true };
        ed.value = clone(noOwn(card)); const keep = Object.fromEntries(Object.entries(card).filter(([k]) => isOwnKey(k)));
        // Der HA-Editor „räumt“ die Karte beim Öffnen auf und meldet das als Änderung.
        // Diese erste Meldung kurz nach dem Öffnen zählt nicht als Änderung des Benutzers.
        const openedAt = Date.now();
        let first = true;
        ed.addEventListener("config-changed", (ev) => {
          ev.stopPropagation();
          const conf = ev.detail && ev.detail.config;
          if (!conf || typeof conf !== "object" || !conf.type) return;
          const quiet = first && Date.now() - openedAt < 2000;
          first = false;
          this._replaceCard({ ...conf, ...keep }, quiet);
        });
        box.innerHTML = "";
        box.appendChild(ed);
        ok = true;
      }
    } catch (e) { console.warn(LOG, "HA-Karteneditor nicht verfügbar", e); ok = false; }
    if (!ok) this._textEditor(box, card);
    const sw = document.createElement("div");
    sw.className = "row"; sw.style.marginTop = "8px";
    sw.innerHTML = `<button class="b mini" data-act="textEdit">${ok ? "Als Text bearbeiten" : ""}</button>`;
    if (ok) box.appendChild(sw);
  }
  _textEditor(box, card) {
    box.innerHTML = `<textarea id="cardjson" style="min-height:260px">${esc(JSON.stringify(card, null, 2))}</textarea>
      <div class="row" style="margin-top:6px"><button class="b pri" data-act="applyJson">Übernehmen</button><span class="small" id="jsonerr">Format: JSON</span></div>`;
  }
  _replaceCard(conf, quiet = false) {
    const s = this._sel, v = this._hview();
    const ct = this._containers(v)[s.sec];
    if (JSON.stringify(ct.cards[s.c]) === JSON.stringify(conf)) return; // nichts geändert
    ct.cards[s.c] = conf;
    if (quiet) return; // nur aufgeräumt – kein „ungespeichert“
    this._setDirty();
    clearTimeout(this._pt); this._pt = setTimeout(() => { this._renderPreview(); this._renderTree(); }, 400);
  }
  /** Regel aus einer Karte raten: Domäne + Geräteklasse der Entität */
  _guessRule(card) {
    const id = typeof card.entity === "string" ? card.entity : asList(card.entities).map((x) => (typeof x === "string" ? x : x && x.entity)).find(Boolean);
    if (!id) return [{ domain: "light" }];
    const e = collectEntities(this._hass).find((x) => x.entity_id === id);
    const g = { domain: id.split(".")[0] };
    if (e && e.device_class) g.device_class = e.device_class;
    return [g];
  }

  /** Feste Karte → Vorlage + Baustein mit geratener Regel */
  _autoBlock(card) {
    const t = this._cfg.templates;
    let id = slug((card.type || "karte").replace("custom:", "") + "-" + this._cardLabel(card)) || "vorlage";
    while (t[id]) id += "-2";
    t[id] = makeTemplate(clone(card), `${(card.type || "").replace("custom:", "")} (${this._cardLabel(card)})`);
    return { type: BLOCK_CARD, block: { name: this._cardLabel(card), card: "template", template: id, heading: false, any: this._guessRule(card) } };
  }

  _templatesForm() {
    const t = this._cfg.templates;
    const used = (id) => [...asList(this._cfg.room.left), ...asList(this._cfg.room.right), ...this._cfg.pages.flatMap((p) => asList(p.blocks))]
      .filter((b) => b.card === "template" && b.template === id).map((b) => b.name);
    const items = Object.entries(t).map(([id, x]) => `<div class="col" style="padding:10px">
      <div class="row" style="justify-content:space-between"><b>${esc(x.label)}</b><span class="chip">${x.per === "all" ? "eine Karte für alle" : "je Gerät"}</span></div>
      <div class="small">Verwendet in: ${esc(used(id).join(", ") || "—")}</div>
      <pre>${esc(JSON.stringify(x.card, null, 2))}</pre>
      <div class="row" style="margin-top:6px"><button class="b mini danger" data-act="delTemplate" data-id="${esc(id)}">Vorlage löschen</button></div></div>`).join("");
    return `<div><div class="small">Werkzeug</div><div style="font-size:20px;font-weight:700">Kartenvorlagen</div></div>
      <div class="hint">Eine Vorlage ist eine deiner Karten, bei der das Gerät zu <code>{entity}</code> und der Name zu <code>{name}</code> wird. Weitere Platzhalter: <code>{area}</code>, <code>{entity_name}</code>; bei Listen-Karten <code>{entities}</code>. Neue Vorlagen legst du in einem Baustein an: „Karte aus Dashboard als Vorlage …“.</div>
      ${items || `<div class="small">Noch keine Vorlagen.</div>`}`;
  }

  _rawForm() {
    return `<div><div class="small">Werkzeug</div><div style="font-size:20px;font-weight:700">Bauplan ansehen</div></div>
      <div class="hint">So steht der Bauplan in der Dashboard-Konfiguration. Zum Sichern kopieren oder als Datei laden.</div>
      <div class="row"><button class="b" data-act="copyRaw">Kopieren</button><button class="b" data-act="downloadRaw">Als Datei laden</button></div>
      <textarea id="raw" readonly style="min-height:480px">${esc(JSON.stringify(this._cfg, null, 2))}</textarea>`;
  }

  // ------------------------------------------------------------------ Vorlage aus Karte
  async _loadDashboards() {
    if (this._dashCache) return this._dashCache;
    const list = [{ url_path: null, title: "Übersicht (Standard)" }];
    try {
      const ds = await this._hass.callWS({ type: "lovelace/dashboards/list" });
      ds.filter((d) => d.mode !== "yaml" || true).forEach((d) => list.push({ url_path: d.url_path, title: d.title || d.url_path }));
    } catch (e) { console.warn(LOG, "Dashboard-Liste nicht lesbar", e); }
    this._dashCache = list.filter((d) => d.url_path !== this._urlPath);
    return this._dashCache;
  }
  async _loadDashConfig(urlPath) {
    try { return await this._hass.callWS({ type: "lovelace/config", url_path: urlPath }); }
    catch (e) { return null; }
  }
  /** Alle Karten mit einer Entität (auch in Stacks/Abschnitten) einsammeln */
  _flattenCards(conf) {
    const out = [];
    const walk = (node, view) => {
      if (Array.isArray(node)) return node.forEach((n) => walk(n, view));
      if (!node || typeof node !== "object") return;
      if (node.type && (typeof node.entity === "string" || (Array.isArray(node.entities) && node.entities.length))) {
        out.push({ view, card: node });
      }
      for (const [k, v] of Object.entries(node)) if (k === "cards" || k === "sections" || k === "card") walk(v, view);
    };
    asList(conf && conf.views).forEach((v) => walk([v.sections, v.cards], v.title || v.path || "Ansicht"));
    return out;
  }

  async _renderPicker(query = "") {
    const box = this._root.querySelector("#tplpick");
    if (!box) return;
    if (!this._pick) {
      const ds = await this._loadDashboards();
      this._pick = { ds, url: ds.length ? ds[ds.length > 1 ? 1 : 0].url_path : null, cards: [] };
      await this._pickLoad();
      for (const d of ds) { if (this._pick.cards.length) break; this._pick.url = d.url_path; await this._pickLoad(); } // erstes Dashboard, das Karten hat
    }
    const p = this._pick;
    const q = lower(query).split(/\s+/).filter(Boolean);
    const hits = p.cards.filter((x) => q.every((w) => lower(x.view + " " + x.card.type + " " + (x.card.entity || "") + " " + (x.card.name || "")).includes(w))).slice(0, 60);
    box.innerHTML = `<div class="col" style="border-style:dashed">
      <div class="row" style="justify-content:space-between"><b>${this._addTo !== undefined ? "Karte aus einem Dashboard einfügen" : "Karte als Vorlage nehmen"}</b><button class="b mini" data-act="closePicker">Schließen</button></div>
      <div class="row" style="margin-top:8px"><label for="pk-d">Dashboard</label><select id="pk-d" data-pick="dash">${p.ds.map((d) =>
        `<option value="${esc(d.url_path ?? "")}" ${String(d.url_path ?? "") === String(p.url ?? "") ? "selected" : ""}>${esc(d.title)}</option>`).join("")}</select></div>
      <div class="row" style="margin-top:6px"><label for="pk-q">Suchen</label><input id="pk-q" data-pick="q" value="${esc(query)}" placeholder="Teilwörter: Seite, Kartentyp, Gerät …"></div>
      <div style="margin-top:6px;max-height:340px;overflow:auto">${hits.map((x, i) => `<div class="hit">
        <span style="flex:1;min-width:0"><b>${esc(x.card.type)}</b> · ${esc(x.card.name || x.card.entity || (x.card.entities || []).length + " Geräte")}<br><span class="small">Seite ${esc(x.view)}</span></span>
        <button class="b mini" data-act="useCard" data-ci="${p.cards.indexOf(x)}">Übernehmen</button></div>`).join("") || `<div class="small">Keine Karten gefunden.</div>`}</div>
      <div class="small" style="margin-top:6px">Gerät → {entity}, Name → {name}. Alles andere (card_mod, Größen, Aktionen) bleibt genau so.</div></div>`;
  }
  async _pickLoad() {
    const conf = await this._loadDashConfig(this._pick.url || null);
    this._pick.cards = this._flattenCards(conf);
  }

  // ------------------------------------------------------------------ Aus Bestand übernehmen
  async _importForm(m) {
    const ds = await this._loadDashboards();
    if (!this._imp) this._imp = { url: ds.length > 1 ? ds[1].url_path : (ds[0] || {}).url_path, rows: null };
    const imp = this._imp;
    if (!imp.rows) {
      const conf = await this._loadDashConfig(imp.url || null);
      imp.rows = this._classifyViews(conf);
    }
    const sel = (r, i) => `<select data-imp="${i}">${[["hand", "als Handseite übernehmen"], ["link", "verknüpfen (live, dort pflegen)"], ["gen", "wird generiert (weglassen)"], ["skip", "weglassen"]]
      .map(([v, l]) => `<option value="${v}" ${r.action === v ? "selected" : ""}>${l}</option>`).join("")}</select>`;
    m.innerHTML = `<div><div class="small">Werkzeug</div><div style="font-size:20px;font-weight:700">Aus Bestand übernehmen</div></div>
      <div class="hint">Liest ein bestehendes Dashboard. Seiten, die zu einer Etage oder einem Raum passen, erzeugt HomeCockpit künftig selbst; alles andere wird als feste Seite übernommen. Navigationsknöpfe werden auf dieses Dashboard umgebogen. Erst „Speichern“ schreibt etwas.</div>
      <div class="row"><label for="im-d">Dashboard</label><select id="im-d" data-imp="dash">${ds.map((d) =>
        `<option value="${esc(d.url_path ?? "")}" ${String(d.url_path ?? "") === String(imp.url ?? "") ? "selected" : ""}>${esc(d.title)}</option>`).join("")}</select></div>
      ${imp.rows && imp.rows.length ? `<div class="row"><label style="min-width:0"><input type="checkbox" data-imp="merge" ${imp.merge !== false ? "checked" : ""} style="width:auto;min-height:0">
        Nur <b>fehlende</b> Seiten ergänzen – schon übernommene (und von dir bearbeitete) Seiten bleiben unverändert</label></div>
      <table><tr><th>Seite</th><th>Erkannt</th><th>Übernehmen als</th></tr>${imp.rows.map((r, i) =>
        `<tr><td>${esc(r.title)}<div class="small">/${esc(r.path)}</div></td><td class="small">${esc(r.why)}</td><td>${sel(r, i)}</td></tr>`).join("")}</table>
        <div class="row"><button class="b pri" data-act="applyImport">Übernehmen</button><span class="small">${imp.merge !== false ? "ergänzt nur fehlende Seiten" : "ersetzt alle festen Seiten"}</span></div>`
        : `<div class="small">Keine Seiten gefunden (oder Dashboard ist selbst eine Strategie).</div>`}`;
  }

  _classifyViews(conf) {
    if (!conf || !Array.isArray(conf.views)) return [];
    const floors = Object.values(this._hass.floors || {});
    const areas = Object.values(this._hass.areas || {});
    // Etagen, die dieses Dashboard tatsächlich erzeugt (Einstellung „Etagen“)
    const shown = new Set(buildLayout(this._cfg, this._hass).floors.map((f) => f.floor_id));
    return conf.views.map((v) => {
      const title = v.title || v.path || "";
      const keys = [slug(title), slug(v.path || ""), lower(v.path || "")];
      // Etage erkennen: Name, ID, Aliase, übliche Abkürzungen (EG = Erdgeschoss …)
      const ABBR = { eg: "erdgeschoss", og: "obergeschoss", dg: "dachgeschoss", kg: "keller", ug: "untergeschoss" };
      const norm = (t) => { const x = slug(t).replace(/^\d+-/, ""); return ABBR[x] || x; };
      const fKeys = keys.map(norm);
      let f = floors.find((x) => [x.name, x.floor_id, ...asList(x.aliases)].some((n) => fKeys.includes(norm(n))));
      const a = areas.find((x) => keys.includes(slug(x.name)) || keys.includes(lower(x.area_id)));
      const empty = !asList(v.sections).some((s) => asList(s.cards).length) && !asList(v.cards).length;
      // Etagenseite = (fast) nur Navigationsknöpfe. Hat sie eigene Inhalte (z. B. Keller mit Heizungsanlage),
      // bleibt sie Handseite und ersetzt die generierte Etage (gleicher Pfad).
      const cardsOf = (n, out = []) => { if (Array.isArray(n)) n.forEach((x) => cardsOf(x, out));
        else if (n && typeof n === "object") { if (n.type && !["horizontal-stack", "vertical-stack", "grid"].includes(n.type)) out.push(n);
          ["cards", "sections"].forEach((k) => n[k] && cardsOf(n[k], out)); } return out; };
      const all = cardsOf([v.sections, v.cards]).filter((c) => c.type !== "heading");
      const nav = all.filter((c) => c.tap_action && c.tap_action.action === "navigate");
      const navOnly = all.length > 0 && nav.length >= all.length * 0.7;
      // Reine Knopf-Seite, deren Ziele Räume EINER Etage sind → diese Etage
      if (!f && navOnly) {
        const count = {};
        const homeLike = (c) => /(^|\/)(tablet-home|home|uebersicht|lovelace)$/.test(String(c.tap_action.navigation_path));
        const realNav = nav.filter((c) => !homeLike(c));
        realNav.forEach((c) => {
          const last = lower(String(c.tap_action.navigation_path).split("/").pop());
          const ar = areas.find((x) => slug(x.name) === last || lower(x.area_id) === last || slug(byArea(this._cfg.paths, x) || "") === last);
          if (ar && ar.floor_id) count[ar.floor_id] = (count[ar.floor_id] || 0) + 1;
        });
        const best = Object.entries(count).sort((x, y) => y[1] - x[1])[0];
        // nur wenn mind. 2 und mind. 70 % der Knöpfe Räume dieser Etage sind (sonst z. B. Menüseite „weiteres“)
        if (best && best[1] >= 2 && best[1] >= realNav.length * 0.7) f = floors.find((x) => x.floor_id === best[0]);
      }
      let action = "hand", why = "eigene Seite";
      if (v.strategy) { action = "skip"; why = "Strategie-Seite"; }
      else if (v.type === "panel" && asList(v.cards).some((c) => /^custom:home-cockpit-editor/.test(c.type))) { action = "skip"; why = "HomeCockpit-Editor"; }
      else if (empty) { action = "skip"; why = "leer"; }
      else if (f && navOnly && !shown.has(f.floor_id)) { why = `Etage ${f.name} ist nicht im Dashboard – als Handseite`; }
      else if (f && navOnly) { action = "gen"; why = `Etage ${f.name} (nur Raumknöpfe)`; }
      else if (f) { why = `Etage ${f.name} mit eigenen Inhalten – als Handseite`; }
      else if (a && a.floor_id && !shown.has(a.floor_id)) { why = `Raum ${a.name} – Etage nicht im Dashboard, als Handseite`; }
      else if (a && a.floor_id) { action = "gen"; why = `Raum ${a.name}`; }
      else if (a) { why = `Bereich ${a.name} ohne Etage – als Handseite`; }
      return { title, path: v.path || slug(title), view: v, action, why, area: a, floor: f };
    });
  }

  _applyImport() {
    const imp = this._imp, c = this._cfg;
    const oldBase = "/" + (imp.url || "lovelace") + "/";
    const newBase = "/" + (this._urlPath || "lovelace") + "/";
    const fix = (v) => JSON.parse(JSON.stringify(v).split(`"${oldBase}`).join(`"${newBase}`));
    const hand = imp.rows.filter((r) => r.action === "hand" || r.action === "link").map((r) => r.action === "link"
      ? { link: { dashboard: imp.url || null, path: r.path }, title: r.title, path: r.path, ...(r.view.icon ? { icon: r.view.icon } : {}), ...(r.view.subview ? { subview: true } : {}) }
      : fix(r.view));
    const existing = new Set([...pathsOf(c.views_before), ...pathsOf(c.views_after)]);
    const merge = imp.merge !== false && existing.size > 0;
    if (merge) {
      // nur fehlende Seiten hinten anhängen, bearbeitete Seiten bleiben
      const add = hand.filter((v) => !existing.has(v.path));
      c.views_after = [...asList(c.views_after), ...add];
      this._lastImportCount = add.length;
    } else {
      c.views_before = hand.slice(0, 1);
      c.views_after = hand.slice(1);
      c.home_path = hand.length ? hand[0].path : c.home_path;
      this._lastImportCount = hand.length;
    }
    c.dashboard_path = "/" + (this._urlPath || "lovelace");
    // Alte Pfade beibehalten, damit Knöpfe auf den Handseiten weiter funktionieren
    const paths = { ...(c.paths || {}) };
    // Pfade, die jetzt eine feste Seite sind, dürfen keiner Etage/keinem Raum mehr zugeordnet sein
    const handNow = new Set([...pathsOf(c.views_before), ...pathsOf(c.views_after)]);
    Object.keys(paths).forEach((k) => { if (handNow.has(paths[k])) delete paths[k]; });
    imp.rows.filter((r) => r.action === "gen").forEach((r) => {
      const name = r.floor && !r.area ? r.floor.name : r.area ? r.area.name : r.floor ? r.floor.name : null;
      if (name && r.path && r.path !== slug(name)) paths[name] = r.path;
    });
    c.paths = paths;
    this._setDirty();
    this._sel = { kind: "hand" };
    this._renderAll();
    this._status(`${this._lastImportCount} Seiten übernommen – noch nicht gespeichert`);
  }

  // ------------------------------------------------------------------ Nicht zugeordnet
  async _unassignedForm(m) {
    const all = await explainAll(this._cfg, this._hass);
    const miss = all.filter((e) => e.status === "missing");
    const groups = {};
    miss.forEach((e) => (groups[e.why] = groups[e.why] || []).push(e));
    const nSys = all.filter((e) => e.status === "system").length;
    const nIgn = all.filter((e) => e.status === "ignored").length;
    const nDet = all.filter((e) => e.status === "detail").length;
    // Vorschläge für ganze Gruppen: die häufigsten Integrationen und Domänen unter den fehlenden
    const areaNames = this._hass.areas || {};
    const top = (key, list = miss) => Object.entries(list.reduce((o, e) => (e[key] ? (o[e[key]] = (o[e[key]] || 0) + 1, o) : o), {}))
      .sort((a, b) => b[1] - a[1]).slice(0, 8);
    // Bereiche ohne Etage (z. B. „geparkt“, „Administrator“) – erscheinen nie, ganze Bereiche ignorierbar
    const noFloor = top("area_name", miss.filter((e) => e.why === "Bereich ohne Etage").map((e) => ({ ...e, area_name: (areaNames[e.area_id] || {}).name })));
    const rules = asList(this._cfg.ignore);
    this._unassignedList = all.filter((e) => e.status === "missing" || e.status === "ignored");
    // Knöpfe auf Handseiten, deren Ziel es in diesem Dashboard nicht (mehr) gibt
    const { floors } = buildLayout(this._cfg, this._hass);
    const have = new Set([...pathsOf(this._cfg.views_before), ...pathsOf(this._cfg.views_after),
      ...floors.filter((f) => !f.hand).map((f) => f.path), ...floors.flatMap((f) => f.areas.map((a) => a.path)),
      ...asList(this._cfg.pages).map((pg) => pg.path || slug(pg.title)), "nicht-zugeordnet", "homecockpit"]);
    const base = "/" + (this._urlPath || "lovelace") + "/";
    const dead = [];
    const scan = (n, page) => {
      if (Array.isArray(n)) return n.forEach((x) => scan(x, page));
      if (!n || typeof n !== "object") return;
      const np = n.tap_action && n.tap_action.navigation_path;
      if (typeof np === "string") {
        const inside = np.startsWith(base) || !np.startsWith("/");
        const target = np.startsWith(base) ? np.slice(base.length) : np;
        if (inside && !have.has(target.split("#")[0])) dead.push({ page, target, name: n.name || n.entity || n.type });
      }
      Object.values(n).forEach((v) => scan(v, page));
    };
    [...asList(this._cfg.views_before), ...asList(this._cfg.views_after)].forEach((v) => scan(v.sections || v.cards, v.title || v.path));
    m.innerHTML = `<div><div class="small">Werkzeug</div><div style="font-size:20px;font-weight:700">Nicht zugeordnet (${miss.length})</div></div>
      ${dead.length ? `<div class="hint warn"><b>${dead.length} Knöpfe führen ins Leere</b> – Ziel gibt es in diesem Dashboard nicht:
        ${dead.map((d) => `<div class="small">Seite ${esc(d.page)} · ${esc(d.name)} → <code>${esc(d.target)}</code></div>`).join("")}
        <div class="small" style="margin-top:4px">Lösung: Seite übernehmen, Etage in „Etagen“ aufnehmen oder unter „Eigene Pfade“ zuordnen (z. B. <code>EG = erdgeschoss</code>).</div></div>` : ""}
      <div class="hint">Geräte, die mit dem aktuellen (auch ungespeicherten) Bauplan nirgends erscheinen. Lösung: Bereich in HA setzen, Baustein-Regel erweitern oder bewusst weglassen.
        Nicht gezählt: ${nSys} System-Entitäten (Personen, Automationen, Updates …), ${nDet} Gerätedetails (Zählerstände, Strom/Spannung, Einstellungen)${nIgn ? `, ${nIgn} ignoriert` : ""}.</div>
      <div class="row"><button class="b" data-act="downloadUnassigned">Liste herunterladen (${miss.length} + ${nIgn} ignoriert)</button></div>
      <div class="col" style="padding:10px">
        <div class="lbl" style="margin-bottom:4px">Ganze Gruppen ignorieren</div>
        <div class="small">Zählt dann nicht mehr als „nicht zugeordnet“. Bausteine, die so etwas ausdrücklich zeigen, zeigen es weiter.</div>
        <div class="row" style="flex-wrap:wrap;gap:6px;margin-top:6px">
          ${top("platform").map(([v, n]) => `<button class="b mini" data-act="ignoreAdd" data-k="integration" data-v="${esc(v)}">Integration ${esc(v)} (${n})</button>`).join("")}
          ${top("domain").map(([v, n]) => `<button class="b mini" data-act="ignoreAdd" data-k="domain" data-v="${esc(v)}">Domäne ${esc(v)} (${n})</button>`).join("")}
          ${noFloor.map(([v, n]) => `<button class="b mini" data-act="ignoreAdd" data-k="area" data-v="${esc(v)}">Bereich ${esc(v)} (${n})</button>`).join("")}
        </div>
        <div class="row" style="margin-top:6px"><input id="ign-word" placeholder="Stichwort, z. B. unifi_wan oder Trend"><button class="b mini" data-act="ignoreWord">Stichwort ignorieren</button></div>
        ${rules.length ? `<div style="margin-top:6px">${rules.map((g, i) => `<div class="hit"><span>${esc(Object.entries(g).map(([k, v]) => `${CRITERIA_TEXT[k] || k} ${listText(v)}`).join(" + "))}</span>
          <span class="id">${all.filter((e) => e.status === "ignored" && matchGroup(e, g, this._ctx)).length} Entitäten</span>
          <button class="b mini" data-act="ignoreDel" data-i="${i}">× wieder zählen</button></div>`).join("")}</div>` : ""}
      </div>
      <div class="small" style="margin-top:8px">Gruppen antippen zum Aufklappen.</div>
      ${Object.entries(groups).sort((a, b) => (b[1][0].orphan ? 1 : 0) - (a[1][0].orphan ? 1 : 0) || b[1].length - a[1].length).map(([why, list]) => `<details>
        <summary class="lbl" style="margin:8px 0 4px;cursor:pointer">${esc(why)} (${list.length})</summary>
        ${why.startsWith("kein Baustein passt") ? `<div class="row"><button class="b mini" data-act="blockFromGroup" data-d="${esc(list[0].domain)}" data-c="${esc(list[0].device_class || "")}">+ Raum-Baustein „${esc(blockNameFor(list[0].domain, list[0].device_class))}“ anlegen</button></div>` : ""}
        ${list.slice(0, 80).map((e) => `<div class="hit"><span>${esc(e.name)}</span><span class="id">${esc(e.entity_id)}</span>
          <button class="b mini" data-act="excludeGlobal" data-e="${esc(e.entity_id)}" title="Nie automatisch zeigen">ignorieren</button></div>`).join("")}
        ${list.length > 80 ? `<div class="small">… und ${list.length - 80} weitere</div>` : ""}</details>`).join("") || `<div>Alles ist zugeordnet ✓</div>`}
      <div class="small">Ignoriert: ${asList(this._cfg.exclude).length}</div>`;
  }

  // ------------------------------------------------------------------ Vorschau (echte HA-Karten)
  _previewAreas() {
    const { floors } = buildLayout(this._cfg, this._hass);
    return floors.flatMap((f) => f.areas.filter((a) => !a.hand).map((a) => ({ ...a, floor: f.name })));
  }

  async _renderPreview() {
    const box = this._root.querySelector("#prev");
    const s = this._sel;
    const token = (this._pvToken = (this._pvToken || 0) + 1);
    this._pvEls = [];
    if (s.kind === "hpage" || s.kind === "hcard") { await this._renderHandPreview(box, token); return; }
    if (s.kind !== "room" && s.kind !== "pblock" && s.kind !== "page") {
      box.innerHTML = `<div class="lbl">Vorschau</div><div class="small">Einen Baustein wählen, um die Karten zu sehen.</div>`;
      return;
    }
    const cfg = this._cfg;
    const ents = collectEntities(this._hass).filter((e) => !excludedWhy(e, cfg));
    let head = "", hitsHtml = "", cards = [], area = null;
    if (s.kind === "room") {
      const areas = this._previewAreas();
      if (!this._sampleArea || !areas.some((a) => a.area_id === this._sampleArea)) {
        const withHits = areas.find((a) => ents.some((e) => e.area_id === a.area_id && matchBlock(e, this._block(), this._ctx)));
        this._sampleArea = (withHits || areas[0] || {}).area_id;
      }
      area = (this._hass.areas || {})[this._sampleArea] || null;
      head = `<div class="row"><label for="pv-a">Beispielraum</label><select id="pv-a" data-pv="area">${areas.map((a) =>
        `<option value="${esc(a.area_id)}" ${a.area_id === this._sampleArea ? "selected" : ""}>${esc(a.floor)} · ${esc(a.name)}</option>`).join("")}</select></div>`;
      const plan = area ? planRoom(cfg, area, this._ctx, collectEntities(this._hass), hrRoomFor(cfg, await loadHomeRhythm(this._hass), area))
        : { left: [], result: [], ents: [], hr: null, hrClaimed: [] };
      const inArea = plan.ents;
      const idx = (s.side === "left" ? 0 : plan.left.length) + s.i;
      const b = this._block();
      const hits = plan.result[idx] ? plan.result[idx].hits : [];
      const exHits = inArea.filter((e) => asList(b.exclude).includes(e.entity_id) && matchBlock(e, { ...b, exclude: [] }, this._ctx));
      hitsHtml = this._hitList(b, hits, exHits, inArea);
      if (plan.hr) {
        hitsHtml = `<div class="hint" style="margin-top:6px">Home Rhythm kennt diesen Raum: rechts oben steht die Home-Rhythm-Karte.
          Thermostate und ihre Geräte (${plan.hrClaimed.length}) zeigt diese Karte, der Verlauf nimmt den Raumfühler aus Home Rhythm.</div>` + hitsHtml;
      }
      cards = await sectionFromBlocks([{ block: b, hits }], area, cfg);
      if (plan.hr && s.side === "right" && s.i === 0) cards.unshift(hrCardConf(cfg, area, "tablet"));
    } else {
      const pg = cfg.pages[s.p];
      const blocks = asList(pg.blocks);
      if (s.kind === "pblock") {
        const b = this._block();
        const { result } = assignBlocks(ents, blocks, this._ctx);
        const hits = result[s.i] ? result[s.i].hits : [];
        const exHits = ents.filter((e) => asList(b.exclude).includes(e.entity_id) && matchBlock(e, { ...b, exclude: [] }, this._ctx));
        hitsHtml = this._hitList(b, hits, exHits, ents);
        const secs = await buildPageSections(pg, cfg, this._hass, s.i);
        cards = secs.flatMap((x) => x.cards);
      } else {
        const secs = await buildPageSections(pg, cfg, this._hass);
        cards = secs.flatMap((x) => x.cards);
      }
    }
    if (token !== this._pvToken) return; // veraltet (schnelles Tippen)
    box.innerHTML = `<div class="lbl">Vorschau ${s.kind === "room" && area ? "· Raum " + esc(area.name) : ""}</div>${head}
      <div class="pv" id="pvcards"></div>${hitsHtml}
      <div id="why"></div>`;
    await this._mountCards(box.querySelector("#pvcards"), cards, token);
  }

  async _renderHandPreview(box, token) {
    const s = this._sel, v0 = this._hview();
    if (!v0) { box.innerHTML = ""; return; }
    const v = v0.link ? await resolveLinked(v0, this._hass) : v0;
    const ctx = this._ctx;
    const one = s.kind === "hcard";
    let cards = [], hitsHtml = "";
    if (one) {
      const card = this._hcard();
      if (card && card.type === BLOCK_CARD) {
        const ents = collectEntities(this._hass).filter((e) => !excludedWhy(e, this._cfg));
        const b = card.block;
        const { result } = assignBlocks(ents, [b], ctx);
        const exHits = ents.filter((e) => asList(b.exclude).includes(e.entity_id) && matchBlock(e, { ...b, exclude: [] }, ctx));
        hitsHtml = this._hitList(b, result[0].hits, exHits, ents);
        cards = await sectionFromBlocks(result, null, this._cfg);
      } else if (card) cards = [card];
    } else {
      const exp = await expandHandView(v, this._cfg, this._hass, ctx);
      cards = this._containers(exp).flatMap((ct) => asList(ct.cards));
    }
    if (token !== this._pvToken) return;
    box.innerHTML = `<div class="lbl">Vorschau · ${one ? "Karte" : "Seite " + esc(v.title || v.path)}</div><div class="pv" id="pvcards"></div>${hitsHtml}<div id="why"></div>`;
    await this._mountCards(box.querySelector("#pvcards"), cards, token);
  }

  _hitList(b, hits, exHits, scope) {
    const rows = [...hits.map((e) => ({ e, on: true })), ...exHits.map((e) => ({ e, on: false }))];
    return `<div><div class="lbl" style="margin:6px 0 2px">Treffer ${hits.length}${exHits.length ? ` · ${exHits.length} ausgenommen` : ""}</div>
      ${rows.map(({ e, on }, i) => `<div class="hit"><input type="checkbox" id="h${i}" data-hit="${esc(e.entity_id)}" ${on ? "checked" : ""}>
        <label for="h${i}" class="${on ? "" : "off"}">${esc(e.name)}</label><span class="id">${esc(e.entity_id)}</span></div>`).join("")
        || `<div class="small" style="padding:6px 0">Keine Treffer – Regel anpassen (oder schon von einem früheren Baustein vergeben).</div>`}
      <div class="small" style="margin-top:4px">Haken weg = Ausnahme für diesen Baustein.</div></div>`;
  }

  async _mountCards(el, cards, token) {
    if (!cards.length) { el.innerHTML = `<div class="small">Leer – wird ausgeblendet.</div>`; return; }
    let helpers = null;
    try { helpers = window.loadCardHelpers ? await window.loadCardHelpers() : null; } catch (e) { helpers = null; }
    if (token !== this._pvToken) return;
    el.innerHTML = "";
    for (const conf of cards) {
      // Pop-up-Karten (z. B. Bubble Card) greifen beim Aufbau in die ganze Seite ein und blenden den
      // Editor aus → in der Vorschau nur als Platzhalter zeigen. Im Dashboard funktionieren sie normal.
      if (isPopupCard(conf)) {
        const ph = document.createElement("div");
        ph.className = "pvwrap";
        ph.innerHTML = `<div class="col" style="padding:10px;border-style:dashed"><b>Pop-up: ${esc(conf.name || conf.title || conf.hash || "")}</b>
          <div class="small">${esc(conf.hash || "")} · ${esc(conf.type)} – öffnet sich im Dashboard, in der Vorschau nur als Platzhalter</div></div>`;
        el.appendChild(ph);
        continue;
      }
      const wrap = document.createElement("div");
      wrap.className = "pvwrap" + (conf.type === "tile" || conf.type === "button" ? " half" : "");
      let card;
      try {
        // Vorschau ohne Sichtbarkeitsbedingung, damit z. B. „Offen“ auch geschlossen zu sehen ist
        const c = { ...conf }; delete c.visibility;
        card = helpers ? helpers.createCardElement(c) : document.createElement("div");
        if (!helpers) card.textContent = conf.type + (conf.entity ? " · " + conf.entity : "");
        card.hass = this._hass;
      } catch (e) {
        card = document.createElement("div"); card.textContent = "Karte nicht darstellbar: " + conf.type;
      }
      this._pvEls.push(card);
      wrap.appendChild(card);
      const shield = document.createElement("div");
      shield.className = "shield"; // Klicks gehen an „Warum?“, nicht an die Karte
      shield.dataset.why = JSON.stringify({ type: conf.type, entity: conf.entity || null });
      wrap.appendChild(shield);
      el.appendChild(wrap);
    }
  }

  async _showWhy(info, wrap) {
    this._root.querySelectorAll(".pvwrap.sel").forEach((x) => x.classList.remove("sel"));
    if (wrap) wrap.classList.add("sel");
    const box = this._root.querySelector("#why");
    if (!box) return;
    const b = this._block(), s = this._sel;
    const rows = [];
    if (s.kind === "hpage" || (s.kind === "hcard" && !b)) rows.push(["Karte", "feste Karte – steht genau so in der Seite"], ["Seite", (this._hview() || {}).title || ""]);
    else if (info.type === "heading") rows.push(["Karte", "Überschrift des Bausteins"]);
    else if (info.type === "custom:home-rhythm-card" && s.kind === "room") rows.push(["Karte", "Home-Rhythm-Raumkarte – automatisch, weil Home Rhythm diesen Raum kennt"],
      ["Abschalten", "Etagen & Raumknöpfe › „Home Rhythm nutzen“"]);
    else {
      rows.push(["Ansicht", s.kind === "room" ? "Raumseite (je Bereich)" : s.kind === "hcard" ? `Feste Seite „${(this._hview() || {}).title || ""}“`
        : `Seite „${this._cfg.pages[s.p].title}“`]);
      if (s.kind === "room") rows.push(["Raum", ((this._hass.areas || {})[this._sampleArea] || {}).name || "—"]);
      if (b) rows.push(["Baustein", `${b.name} · Karte: ${b.card === "template" ? "Vorlage " + ((this._cfg.templates[b.template] || {}).label || b.template) : b.card || "tile"}`]);
      if (b) rows.push(["Regel", asList(b.any).map((g) => Object.entries(g).map(([k, v]) => `${(CRITERIA.find((c) => c[0] === k) || [k, k])[1]} = ${listText(v)}`).join(" UND ")).join(" ODER ") || "alles"]);
      if (info.entity) {
        const e = collectEntities(this._hass).find((x) => x.entity_id === info.entity);
        if (e) rows.push(["Dieses Gerät", `${e.domain}${e.device_class ? " · " + e.device_class : ""}${e.labels.length ? " · Label " + e.labels.join(", ") : ""}`]);
      }
    }
    box.innerHTML = `<div class="lbl" style="margin-top:6px">Warum ist diese Karte hier?</div>
      ${rows.map(([k, v]) => `<div style="background:var(--hc-soft);border-radius:8px;padding:6px 9px;margin-top:5px"><div class="small">${esc(k)}</div>${esc(v)}</div>`).join("")}
      ${info.entity && b ? `<div class="row" style="margin-top:6px"><button class="b mini" data-act="hideHere" data-e="${esc(info.entity)}">Hier ausblenden</button></div>` : ""}`;
  }

  // ------------------------------------------------------------------ Ereignisse
  async _onClick(ev) {
    const t = ev.target.closest("[data-act],.shield");
    if (!t) return;
    if (t.classList.contains("shield")) { this._showWhy(JSON.parse(t.dataset.why), t.parentElement); return; }
    const a = t.dataset.act, c = this._cfg, d = t.dataset;
    const list = this._blockList();
    const renderAll = () => { this._setDirty(); this._renderAll(); };
    switch (a) {
      case "sel":
        this._sel = { kind: d.kind, side: d.side, i: d.i !== undefined ? +d.i : undefined, p: d.p !== undefined ? +d.p : undefined,
          key: d.key, v: d.v !== undefined ? +d.v : undefined };
        this._pick = null;
        this._renderAll(); break;
      case "addRoomBlock":
        c.room[d.side].push({ name: "Neuer Baustein", card: "tile", any: [{ domain: "light" }] });
        this._sel = { kind: "room", side: d.side, i: c.room[d.side].length - 1 }; renderAll(); break;
      case "addPageBlock":
        c.pages[+d.p].blocks = asList(c.pages[+d.p].blocks);
        c.pages[+d.p].blocks.push({ name: "Neuer Baustein", card: "tile", any: [{ domain: "sensor", device_class: "temperature" }] });
        this._sel = { kind: "pblock", p: +d.p, i: c.pages[+d.p].blocks.length - 1 }; renderAll(); break;
      case "addPage": {
        const n = c.pages.length + 1;
        c.pages.push({ title: "Neue Seite " + n, path: "seite-" + n, blocks: [] });
        this._sel = { kind: "page", p: c.pages.length - 1 }; renderAll(); break;
      }
      case "delPage":
        c.pages.splice(this._sel.p, 1); this._sel = { kind: "floors" }; renderAll(); break;
      case "delBlock":
        list.splice(this._sel.i, 1);
        this._sel = this._sel.kind === "room" ? { kind: "floors" } : { kind: "page", p: this._sel.p }; renderAll(); break;
      case "moveBlock": {
        const i = this._sel.i, j = i + +d.d;
        if (j < 0 || j >= list.length) return;
        [list[i], list[j]] = [list[j], list[i]]; this._sel.i = j; renderAll(); break;
      }
      case "switchSide": {
        const from = this._sel.side, to = from === "left" ? "right" : "left";
        const [b] = c.room[from].splice(this._sel.i, 1); c.room[to].push(b);
        this._sel = { kind: "room", side: to, i: c.room[to].length - 1 }; renderAll(); break;
      }
      case "addGroup": { const b = this._block(); b[d.key] = asList(b[d.key]); b[d.key].push({}); renderAll(); break; }
      case "delGroup": { const b = this._block(); b[d.key].splice(+d.g, 1); if (!b[d.key].length) delete b[d.key]; renderAll(); break; }
      case "pickTemplate": { // Die Liste steht unter dem Formular: hinblättern, sonst wirkt der Knopf wirkungslos
        this._pick = null; await this._renderPicker(""); const box = this._root.querySelector("#tplpick"); if (box) box.scrollIntoView({ block: "start", behavior: "smooth" }); break; }
      case "closePicker": { const box = this._root.querySelector("#tplpick"); if (box) box.innerHTML = ""; this._pick = null; break; }
      case "useCard": {
        const x = this._pick.cards[+d.ci];
        if (this._sel.kind === "hpage" && this._addTo !== undefined) {
          const s = this._sel, ct = this._containers(this._hview())[this._addTo];
          ct.cards = asList(ct.cards); ct.cards.push(clone(x.card));
          this._sel = { kind: "hcard", key: s.key, v: s.v, sec: this._addTo, c: ct.cards.length - 1 };
          this._addTo = undefined; this._pick = null; renderAll(); break;
        }
        let id = slug(x.card.type.replace("custom:", "") + "-" + (x.card.name || x.view)) || "vorlage";
        while (c.templates[id]) id += "-2";
        c.templates[id] = makeTemplate(clone(x.card), `${x.card.type.replace("custom:", "")} (${x.view})`);
        const b = this._block(); b.card = "template"; b.template = id;
        this._pick = null; renderAll();
        this._status("Vorlage angelegt – noch nicht gespeichert"); break;
      }
      case "delTemplate": delete c.templates[d.id]; renderAll(); break;
      case "handDel": c[d.key].splice(+d.i, 1); renderAll(); break;
      case "handMove": {
        const [v] = c[d.key].splice(+d.i, 1);
        const other = d.key === "views_before" ? "views_after" : "views_before";
        c[other] = asList(c[other]); if (other === "views_before") c[other].push(v); else c[other].unshift(v);
        renderAll(); break;
      }
      case "applyImport": this._applyImport(); break;
      case "excludeGlobal": c.exclude = [...asList(c.exclude), d.e]; this._setDirty(); this._renderMain(); break;
      case "blockFromGroup": {
        // neuer Raum-Baustein (linke Spalte) für genau diese Domäne/Geräteklasse – danach im Editor anpassbar
        if (!c.room) c.room = clone(DEFAULT_ROOM);
        const g = { domain: d.d, ...(d.c ? { device_class: d.c } : {}) };
        c.room.left = [...asList(c.room.left), { name: blockNameFor(d.d, d.c), card: "tile", any: [g] }];
        renderAll(); this._status(`Baustein „${blockNameFor(d.d, d.c)}“ angelegt (links unter Raum) – noch nicht gespeichert`);
        break;
      }
      case "ignoreAdd": c.ignore = [...asList(c.ignore), { [d.k]: d.v }]; this._setDirty(); this._renderMain(); break;
      case "ignoreWord": {
        const w = (this._root.querySelector("#ign-word") || {}).value;
        if (w && w.trim()) { c.ignore = [...asList(c.ignore), { name_contains: w.trim() }]; this._setDirty(); this._renderMain(); }
        break;
      }
      case "ignoreDel": c.ignore = asList(c.ignore).filter((_, i) => i !== +d.i); if (!c.ignore.length) delete c.ignore; this._setDirty(); this._renderMain(); break;
      case "hideHere": { const b = this._block(); b.exclude = [...asList(b.exclude), d.e]; this._setDirty(); this._renderPreview(); break; }
      case "copyRaw": {
        // navigator.clipboard gibt es nur über HTTPS; im Heimnetz (http://…:8123) und in der App
        // daher Rückfall auf Markieren + execCommand.
        const text = JSON.stringify(c, null, 2);
        let ok = false;
        try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); ok = true; } } catch (e) { ok = false; }
        if (!ok) {
          const ta = this._root.querySelector("#raw");
          try { ta.focus(); ta.select(); ta.setSelectionRange(0, text.length); ok = document.execCommand("copy"); } catch (e) { ok = false; }
        }
        this._status(ok ? "Kopiert ✓" : "Bitte jetzt „Kopieren“ aus dem Menü wählen (Text ist markiert)");
        break;
      }
      case "downloadUnassigned": {
        // CSV (Semikolon, mit BOM) – öffnet sich in Numbers/Excel, lässt sich auch einfach weitergeben
        const areas = this._hass.areas || {};
        const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
        const rows = [["Status", "Grund", "Entität", "Name", "Domäne", "Geräteklasse", "Integration", "Bereich", "Zustand"],
          ...asList(this._unassignedList).map((e) => [e.status === "ignored" ? "ignoriert" : "fehlt", e.why, e.entity_id, e.name,
            e.domain, e.device_class, e.platform, (areas[e.area_id] || {}).name || "", e.state])];
        const blob = new Blob(["\ufeff" + rows.map((r) => r.map(cell).join(";")).join("\r\n")], { type: "text/csv" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `homecockpit-nicht-zugeordnet-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        this._status("Liste wird geladen");
        break;
      }
      case "downloadRaw": {
        const blob = new Blob([JSON.stringify(c, null, 2)], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `homecockpit-bauplan-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        this._status("Datei wird geladen");
        break;
      }
      case "hcardSel":
        this._sel = { kind: "hcard", key: this._sel.key, v: this._sel.v, sec: +d.sec, c: +d.c };
        this._renderAll(); break;
      case "hpageBack": this._sel = { kind: "hpage", key: this._sel.key, v: this._sel.v }; this._renderAll(); break;
      case "hcardMoveAt": case "hcardMove": {
        const s = this._sel, v = this._hview();
        const sec = a === "hcardMoveAt" ? +d.sec : s.sec, ci = a === "hcardMoveAt" ? +d.c : s.c;
        const conts = this._containers(v), arr = conts[sec].cards, j = ci + +d.d;
        if (j >= 0 && j < arr.length) { [arr[ci], arr[j]] = [arr[j], arr[ci]]; if (a === "hcardMove") s.c = j; }
        else if (j < 0 && sec > 0) { const [x] = arr.splice(ci, 1); conts[sec - 1].cards = asList(conts[sec - 1].cards); conts[sec - 1].cards.push(x); if (a === "hcardMove") { s.sec = sec - 1; s.c = conts[sec - 1].cards.length - 1; } }
        else if (j >= arr.length && sec < conts.length - 1) { const [x] = arr.splice(ci, 1); conts[sec + 1].cards = asList(conts[sec + 1].cards); conts[sec + 1].cards.unshift(x); if (a === "hcardMove") { s.sec = sec + 1; s.c = 0; } }
        else return;
        renderAll(); break;
      }
      case "hcardDel": { const s = this._sel; this._containers(this._hview()).at(s.sec).cards.splice(s.c, 1); this._sel = { kind: "hpage", key: s.key, v: s.v }; renderAll(); break; }
      case "hcardDup": { const s = this._sel, arr = this._containers(this._hview())[s.sec].cards; arr.splice(s.c + 1, 0, clone(arr[s.c])); s.c += 1; renderAll(); break; }
      case "hcardAdd": {
        this._addTo = +d.sec; this._pick = null; await this._renderPicker("");
        const box = this._root.querySelector("#tplpick");
        if (box) box.insertAdjacentHTML("afterbegin", `<div class="row" style="margin-bottom:6px"><button class="b" data-act="hcardAddEmpty">Leere Kachel einfügen</button><span class="small">oder unten eine Karte aus einem Dashboard übernehmen</span></div>`);
        break;
      }
      case "hcardAddEmpty": {
        const s = this._sel, ct = this._containers(this._hview())[this._addTo || 0];
        ct.cards = asList(ct.cards); ct.cards.push({ type: "tile", entity: Object.keys(this._hass.states)[0] || "" });
        this._sel = { kind: "hcard", key: s.key, v: s.v, sec: this._addTo || 0, c: ct.cards.length - 1 }; this._addTo = undefined; renderAll(); break;
      }
      case "hsecAdd": { const v = this._hview(); v.sections.push({ type: "grid", cards: [] }); renderAll(); break; }
      case "hsecDel": { const v = this._hview(); v.sections.splice(+d.sec, 1); renderAll(); break; }
      case "hpageDel": { const s = this._sel; c[s.key].splice(s.v, 1); this._sel = { kind: "hand" }; renderAll(); break; }
      case "design": { const v = this._hview(); this._openDesign(v && !v.link ? v.path : null); break; }
      case "hcardAuto": {
        const s = this._sel;
        this._containers(this._hview())[s.sec].cards[s.c] = this._autoBlock(this._hcard());
        renderAll(); this._status("Automatisch gemacht – Regel prüfen, dann speichern"); break;
      }
      case "textEdit": { const box = this._root.querySelector("#cardedit"); this._edToken = (this._edToken || 0) + 1; this._textEditor(box, this._hcard()); break; }
      case "applyJson": {
        const ta = this._root.querySelector("#cardjson");
        try { const conf = JSON.parse(ta.value); if (!conf || !conf.type) throw new Error("„type“ fehlt"); this._replaceCard(conf); this._root.querySelector("#jsonerr").textContent = "Übernommen ✓"; }
        catch (e) { this._root.querySelector("#jsonerr").textContent = "Fehler: " + e.message; }
        break;
      }
      case "iconList": {
        const slot = t.closest(".iconslot"), grid = slot.querySelector(".icongrid");
        if (!grid.hidden) { grid.hidden = true; break; }
        grid.innerHTML = ICON_CHOICES.map((ic) => `<button class="b mini" data-act="iconPick" data-icon="${ic}" title="${ic}" style="min-height:40px"><ha-icon icon="${ic}"></ha-icon></button>`).join("");
        grid.hidden = false; break;
      }
      case "iconPick": {
        const slot = t.closest(".iconslot"), input = slot.querySelector("input");
        input.value = d.icon; input.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
        slot.querySelector(".icongrid").hidden = true; break;
      }
      case "linkTest": {
        const v = this._hview(), box = this._root.querySelector("#linkdiag"), out = [];
        try {
          const conf = await this._hass.callWS({ type: "lovelace/config", url_path: v.link.dashboard || null });
          out.push(["Dashboard „" + (v.link.dashboard || "Übersicht") + "“", "gefunden" + (conf.strategy ? " – ist aber eine Strategie" : "")]);
          const views = asList(conf.views);
          out.push(["Seiten darin", views.map((x) => x.path || x.title).join(", ") || "keine"]);
          const src = views.find((x) => x.path === v.link.path);
          out.push(["Seite „" + v.link.path + "“", src ? "gefunden" : "NICHT gefunden"]);
          if (src) {
            const types = [];
            const walk = (n) => { if (Array.isArray(n)) n.forEach(walk); else if (n && typeof n === "object") { if (n.type) types.push(n.type); Object.values(n).forEach(walk); } };
            walk([src.sections, src.cards]);
            out.push(["Ansichtsart", (src.type || "masonry") + (src.max_columns ? ", " + src.max_columns + " Spalten" : "")]);
            out.push(["Karten", String(types.filter((t) => !["grid"].includes(t) || true).length)]);
            const custom = [...new Set(types.filter((t) => t.startsWith("custom:")))];
            out.push(["Eigene Kartentypen", custom.map((t) => t + (customElements.get(t.slice(7)) ? " ✓ geladen" : " ✗ NICHT geladen")).join(" · ") || "keine"]);
          }
        } catch (e) { out.push(["Fehler", (e && (e.message || e.code)) || String(e)]); }
        box.innerHTML = out.map(([k, val]) => `<div style="background:var(--hc-soft);border-radius:8px;padding:6px 9px;margin-top:5px"><div class="small">${esc(k)}</div>${esc(val)}</div>`).join("");
        break;
      }
      case "linkToCopy": {
        const s = this._sel, v = this._hview();
        const full = await resolveLinked(v, this._hass);
        delete full.link; c[s.key][s.v] = full; renderAll();
        this._status("Kopie angelegt – ab jetzt hier bearbeiten"); break;
      }
      case "save": await this._save(); break;
      case "undo": this._undo(); break;
    }
  }

  _onInput(ev) {
    const t = ev.target;
    if (t.dataset.pick === "q") { clearTimeout(this._pq); this._pq = setTimeout(() => this._renderPicker(t.value).then(() => {
      const q = this._root.querySelector("#pk-q"); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }), 250); return; }
    if (t.dataset.field && t.type !== "checkbox" && t.tagName !== "SELECT") {
      const b = this._block(); if (!b) return;
      const f = t.dataset.field;
      if (f === "name") b.name = t.value;
      else if (f === "limit") { if (t.value) b.limit = +t.value; else delete b.limit; }
      else if (f === "visible_state") { if (t.value) b.visible_state = t.value; else delete b.visible_state; }
      else {
        const [key, gi, crit] = f.split(".");
        const g = b[key][+gi]; const v = parseList(t.value);
        if (v === undefined) delete g[crit]; else g[crit] = v;
      }
      this._setDirty();
      clearTimeout(this._pt); this._pt = setTimeout(() => { this._renderPreview(); if (f === "name") this._renderTree(); }, 300);
      return;
    }
    if (t.dataset.pfield && t.type !== "checkbox" && t.tagName !== "SELECT") {
      const pg = this._cfg.pages[this._sel.p];
      if (t.value) pg[t.dataset.pfield] = t.value; else delete pg[t.dataset.pfield];
      this._setDirty(); clearTimeout(this._pt); this._pt = setTimeout(() => this._renderTree(), 300); return;
    }
    if (t.dataset.cfield && t.type !== "checkbox") { this._setCfield(t); }
    if ((t.dataset.hpfield === "icon" || t.dataset.pfield === "icon") && t.closest(".iconslot")) {
      const pv = t.closest(".iconslot").querySelector(".iconpv ha-icon"); if (pv) pv.setAttribute("icon", t.value || "mdi:help-circle-outline");
    }
    if (t.dataset.hpfield && t.type !== "checkbox") {
      const v = this._hview(); if (t.value) v[t.dataset.hpfield] = t.value; else delete v[t.dataset.hpfield];
      this._setDirty(); clearTimeout(this._pt); this._pt = setTimeout(() => this._renderTree(), 300);
    }
  }

  _setCfield(t) {
    const c = this._cfg, f = t.dataset.cfield;
    if (f === "paths") {
      const o = {};
      t.value.split("\n").forEach((line) => { const [k, ...r] = line.split("="); if (k && r.length && k.trim() && r.join("=").trim()) o[k.trim()] = r.join("=").trim(); });
      c.paths = o;
    } else if (f.startsWith("outside.")) {
      c.outside = c.outside || {};
      const k = f.split(".")[1];
      const v = k === "areas" ? parseList(t.value) : t.value;
      if (v === undefined || v === "") delete c.outside[k]; else c.outside[k] = k === "areas" ? asList(v) : v;
      if (!Object.keys(c.outside).length) delete c.outside;
    } else if (f === "max_columns") { c.max_columns = +t.value || 2; }
    else if (f === "floors" || f === "area_order") { const v = parseList(t.value); if (v === undefined) delete c[f]; else c[f] = asList(v); }
    else { if (t.value) c[f] = t.value; else delete c[f]; }
    this._setDirty();
  }

  async _onChange(ev) {
    const t = ev.target;
    if (t.dataset.hit) {
      const b = this._block(), id = t.dataset.hit;
      b.exclude = t.checked ? asList(b.exclude).filter((x) => x !== id) : [...asList(b.exclude), id];
      if (!b.exclude.length) delete b.exclude;
      this._setDirty(); this._renderPreview(); return;
    }
    if (t.dataset.pv === "area") { this._sampleArea = t.value; this._renderPreview(); return; }
    if (t.dataset.pick === "dash") { this._pick.url = t.value || null; await this._pickLoad(); this._renderPicker(""); return; }
    if (t.dataset.imp === "dash") { this._imp = { url: t.value || null, rows: null }; this._renderMain(); return; }
    if (t.dataset.imp === "merge") { this._imp.merge = t.checked; this._renderMain(); return; }
    if (t.dataset.imp !== undefined && t.dataset.imp !== "dash") { this._imp.rows[+t.dataset.imp].action = t.value; return; }
    if (t.dataset.field === "cardsel") {
      const b = this._block();
      if (t.value.startsWith("template:")) { b.card = "template"; b.template = t.value.slice(9); }
      else { b.card = t.value; delete b.template; }
      this._setDirty(); this._renderPreview(); return;
    }
    if (t.dataset.field && t.type === "checkbox") {
      const b = this._block(), f = t.dataset.field;
      if (f === "heading") { if (t.checked) delete b.heading; else b.heading = false; }
      if (f === "shared") { if (t.checked) b.shared = true; else delete b.shared; }
      if (f === "group_by") { if (t.checked) b.group_by = "area"; else delete b.group_by; }
      this._setDirty(); this._renderPreview(); return;
    }
    if (t.dataset.pfield && (t.type === "checkbox" || t.tagName === "SELECT")) {
      const pg = this._cfg.pages[this._sel.p], f = t.dataset.pfield;
      const v = t.type === "checkbox" ? t.checked : t.value;
      if (v) pg[f] = v; else delete pg[f];
      this._setDirty(); return;
    }
    if (t.dataset.cfield && t.type === "checkbox") { this._cfg[t.dataset.cfield] = t.checked; this._setDirty(); }
    // ausdrücklich true/false speichern – bei verknüpften Seiten würde „weglassen“ den Wert der Quelle übernehmen
    if (t.dataset.hpfield && t.type === "checkbox") { const v = this._hview(); v.subview = t.checked; this._setDirty(); }
  }

  // ------------------------------------------------------------------ Speichern / Rückgängig
  async _save() {
    const btn = this._root.querySelector("#save");
    btn.disabled = true; this._status("Speichere …");
    try {
      try { localStorage.setItem(this._backupKey(), JSON.stringify(this._orig)); } catch (e) { /* ohne Sicherung weiter */ }
      await this._hass.callWS({ type: "lovelace/config/save", url_path: this._urlPath, config: { strategy: this._cfg } });
      this._orig = clone(this._cfg); this._dirty = false;
      this._status("Gespeichert ✓ – Dashboard wird neu aufgebaut …");
      const to = this._saveTo; this._saveTo = null;
      setTimeout(() => (to ? location.replace(to) : location.reload()), 900);
    } catch (err) {
      btn.disabled = false; this._saveTo = null;
      this._status("Fehler beim Speichern: " + (err && err.message ? err.message : err));
      if (this._design && this._design.active) this._design._bar();
    }
  }

  _undo() {
    let prev = null;
    try { prev = JSON.parse(localStorage.getItem(this._backupKey()) || "null"); } catch (e) { prev = null; }
    if (!prev) { this._status("Keine Sicherung vorhanden"); return; }
    this._cfg = prev;
    if (!this._cfg.room) this._cfg.room = clone(DEFAULT_ROOM);
    this._cfg.templates = this._cfg.templates || {}; this._cfg.pages = asList(this._cfg.pages);
    if (!(this._design && this._design.active)) this._sel = { kind: "floors" };
    this._setDirty(); this._renderAll();
    this._status("Letzte Sicherung geladen – mit „Speichern“ übernehmen");
  }
}

// ---------------------------------------------------------------------------
// Gestalten: feste Seiten direkt auf der Seite bearbeiten (seit 0.4.0)
// ---------------------------------------------------------------------------
//
// Zeigt die echten Karten (hui-card von Home Assistant) im echten Raster und legt nur Bediengriffe darüber.
// Arbeitet auf demselben Bauplan (`_cfg`) wie der Editor-Tab; gespeichert wird über dessen `_save()`.
// Karten werden über Pfade angesprochen: „0/3“ = Abschnitt 0, Karte 3; „0/3/1“ = Karte 1 in der Gruppe 0/3.

const DESIGN_HASH = "#gestalten=";
const GROUP_TYPES = { "vertical-stack": "untereinander", "horizontal-stack": "nebeneinander", grid: "Raster" };
const TILE_COLORS = [["", "nach Zustand"], ["primary", "Hauptfarbe"], ["red", "Rot"], ["pink", "Rosa"], ["purple", "Lila"], ["indigo", "Indigo"],
  ["blue", "Blau"], ["cyan", "Cyan"], ["teal", "Türkis"], ["green", "Grün"], ["amber", "Gelb"], ["orange", "Orange"], ["deep-orange", "Dunkelorange"], ["brown", "Braun"], ["grey", "Grau"]];
const NEW_CARDS = [["tile", "Kachel", "zeigt ein Gerät oder einen Wert", "mdi:card-outline"], ["toggle", "Schalter", "Kachel mit großer Taste", "mdi:toggle-switch-outline"],
  ["button", "Knopf", "öffnet eine Seite oder schaltet", "mdi:gesture-tap-button"], ["gauge", "Anzeige", "Halbkreis für einen Messwert", "mdi:gauge"],
  ["sensor", "Verlauf", "Messwert mit Linie", "mdi:chart-line"], ["heading", "Überschrift", "", "mdi:format-title"], ["clock", "Uhr", "", "mdi:clock-outline"],
  ["group", "Gruppe", "mehrere Karten zusammen", "mdi:select-group"], ["block", "Automatischer Baustein", "alle Geräte, die zu einer Regel passen", "mdi:auto-fix"]];
const CORE_CARDS = ["area", "calendar", "entities", "glance", "history-graph", "humidifier", "iframe", "light", "logbook", "map", "markdown",
  "media-control", "picture", "picture-elements", "picture-entity", "picture-glance", "plant-status", "statistic", "statistics-graph", "thermostat", "todo-list", "weather-forecast"];

const CARD_NAMES = { tile: "Kachel", button: "Knopf", gauge: "Anzeige", sensor: "Verlauf", heading: "Überschrift", clock: "Uhr", entities: "Liste", glance: "Übersicht", markdown: "Text", thermostat: "Thermostat",
  "weather-forecast": "Wetter", "history-graph": "Verlauf", "statistics-graph": "Statistik", "picture-entity": "Bild", "picture-glance": "Bild", "picture-elements": "Bild", picture: "Bild", map: "Karte", calendar: "Kalender",
  "todo-list": "Aufgabenliste", light: "Licht", area: "Bereich", iframe: "Webseite", conditional: "Bedingte Karte", "media-control": "Medien", logbook: "Protokoll", humidifier: "Luftbefeuchter", statistic: "Statistikwert",
  "custom:bubble-card": "Bubble Card", "custom:button-card": "button-card", "custom:home-rhythm-card": "HomeRhythm", "custom:homelines-card": "HomeLines", "custom:homelines-mini-card": "HomeLines Mini" };
const cardName = (t) => CARD_NAMES[t] || String(t || "Karte").replace("custom:", "");

const DESIGN_CSS = `
#root.design > .bar,#root.design > .wrap{display:none}
#dz{display:none} #root.design > #dz{display:block}
#dz{--top:calc(var(--header-height,56px) + var(--safe-area-inset-top,0px));container:dz/inline-size;min-height:80vh;font-size:15px}
#dz button{font:inherit;color:inherit;cursor:pointer} #dz ha-icon{--mdc-icon-size:22px;display:inline-flex}
#dz :focus-visible{outline:3px solid var(--primary-color);outline-offset:2px}
.dbar{position:sticky;top:var(--top);z-index:6;display:flex;align-items:center;gap:2px;padding:6px 10px;background:#0277bd;color:#fff}
.dbar b{flex:1;font-size:18px;font-weight:500;padding-left:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dbar button{border:0;background:none;min-width:44px;height:44px;border-radius:22px;padding:0 9px;display:inline-flex;align-items:center;justify-content:center}
.dbar button:hover{background:#fff2} .dbar button:disabled{opacity:.35;cursor:default}
#dz .dbar .save{background:#fff;color:#01579b;font-weight:600;padding:0 16px;margin-left:4px}
.dtabs{display:flex;gap:2px;overflow-x:auto;padding:0 10px;background:var(--hc-card);border-bottom:1px solid var(--hc-line)}
.dtabs button{border:0;background:none;padding:12px;border-bottom:3px solid transparent;white-space:nowrap;color:var(--hc-sub)!important}
.dtabs button[aria-pressed=true]{border-color:var(--primary-color);color:var(--hc-text)!important;font-weight:600}
.dstrip{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:8px 16px;background:color-mix(in srgb,var(--primary-color) 14%,var(--hc-card));font-size:14px}
.dstrip span{flex:1 1 220px}
#dz .db{border:1px solid var(--hc-line);background:var(--hc-card);border-radius:10px;min-height:44px;padding:6px 14px;display:inline-flex;align-items:center;justify-content:center;gap:8px;font-size:14px}
#dz .db.pri{background:#0288d1;color:#fff;border-color:transparent;font-weight:600} #dz .db:disabled{opacity:.45}
.dstage{background-image:radial-gradient(color-mix(in srgb,var(--hc-sub) 38%,transparent) 1px,transparent 1px);background-size:16px 16px;padding:24px 20px 40px;min-width:0}
.dcont{display:grid;gap:24px 32px;margin:0 auto;align-items:start}
.dsec{min-width:0;border-radius:14px;outline:1px dashed color-mix(in srgb,var(--hc-sub) 55%,transparent);outline-offset:8px}
.dsec.sel{outline:2px solid var(--primary-color)}
#dz .dsh{display:flex;align-items:center;gap:8px;width:100%;border:0;background:var(--hc-soft);border-radius:9px;min-height:36px;padding:4px 10px;margin-bottom:8px;font-size:14px;color:var(--hc-sub);text-align:left}
.dsh span{flex:1}
.dgrid{display:grid;grid-template-columns:repeat(calc(12*var(--span,1)),minmax(0,1fr));gap:8px;grid-auto-rows:min-content}
.cell{position:relative;min-width:0;border-radius:var(--ha-card-border-radius,12px);grid-column:span min(var(--c,12),calc(12*var(--span,1)));grid-row:span var(--r,1);scroll-margin:calc(var(--top) + 70px) 0 48vh}
.cell.full{grid-column:1/-1} .cell.fit{height:calc(var(--r)*64px - 8px)} .cell>hui-card{display:block} .cell.fit>hui-card{height:100%}
.cell:not(.fit){min-height:24px}
.shd{position:absolute;inset:0;z-index:2;border-radius:inherit;cursor:pointer;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.cell:hover>.shd{box-shadow:0 0 0 1px var(--primary-color)}
.cell.sel>.shd{box-shadow:0 0 0 3px var(--primary-color)} .cell.drag{opacity:.35}
.cell.isgrp>.shd{box-shadow:0 0 0 1px color-mix(in srgb,var(--hc-sub) 70%,transparent)} .cell.isgrp.sel>.shd{box-shadow:0 0 0 3px var(--primary-color)}
.cell.open{outline:3px dashed var(--primary-color);outline-offset:4px;border-radius:12px} .cell.open>.shd{display:none} .cell.open>.grip{display:none}
#dz .gtag{position:absolute;left:10px;top:-16px;z-index:5;border:0;border-radius:9px;background:var(--primary-color);color:#fff;font-size:12px;line-height:1;padding:5px 9px}
.gin{display:flex;flex-direction:column;gap:8px} .gin.h{flex-direction:row} .gin.h>.cell{flex:1 1 0} .gin.g{display:grid;grid-template-columns:repeat(var(--gc,3),minmax(0,1fr))} .gin>.cell{grid-column:auto;grid-row:auto}
.grip{position:absolute;right:0;top:0;width:36px;height:36px;z-index:3;display:grid;place-items:center;touch-action:none;cursor:grab;color:var(--hc-sub)}
.grip::before{content:"";width:24px;height:24px;border-radius:7px;background:var(--hc-card);opacity:.88;position:absolute;box-shadow:0 0 0 1px var(--hc-line)}
.grip::after{content:"";position:relative;width:10px;height:14px;background:radial-gradient(currentColor 1.3px,transparent 1.5px) 0 0/5px 5px}
.rs{position:absolute;right:-14px;bottom:-14px;width:44px;height:44px;z-index:4;display:none;place-items:center;touch-action:none;cursor:nwse-resize}
.cell.sel>.rs{display:grid} .rs::after{content:"";width:16px;height:16px;border-radius:50%;background:var(--primary-color);border:3px solid var(--hc-card);box-shadow:0 1px 4px #0007}
.szl{position:absolute;left:8px;bottom:6px;z-index:4;background:var(--primary-color);color:#fff;border-radius:7px;padding:1px 8px;font-size:13px}
.tag{position:absolute;left:8px;top:-9px;z-index:3;font-size:12px;line-height:1.2;padding:2px 7px;border-radius:9px;background:var(--primary-color);color:#fff;pointer-events:none;white-space:nowrap;max-width:calc(100% - 50px);overflow:hidden;text-overflow:ellipsis}
.nix{min-height:56px;display:flex;flex-direction:column;justify-content:center;opacity:.75}
.tag.c{background:#546e7a}
.ph{border:1px dashed var(--hc-sub);border-radius:12px;padding:10px 40px 10px 12px;background:var(--hc-card)}
#dz .dadd{grid-column:span min(6,calc(12*var(--span,1)));min-height:56px;border:2px dashed var(--hc-line);background:color-mix(in srgb,var(--hc-card) 70%,transparent);border-radius:12px;color:var(--hc-sub);display:flex;align-items:center;justify-content:center;gap:6px;font-size:14px}
.ghost{position:fixed;z-index:50;pointer-events:none;border-radius:12px;background:#0288d1;color:#fff;opacity:.92;display:grid;place-items:center;box-shadow:0 10px 28px #0007;font-weight:600;padding:6px;text-align:center;overflow:hidden}
.mark{position:fixed;z-index:49;border-radius:2px;background:var(--primary-color);pointer-events:none}
.dtoast{position:fixed;left:50%;bottom:calc(20px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:60;background:#263238;color:#fff;border-radius:10px;padding:10px 16px;max-width:min(92vw,520px)}
.dp{--hc-card:#1f2b33;--hc-text:#e8eef2;--hc-sub:#b3c0c8;--hc-line:#40505b;--hc-soft:#2c3a44;--hc-acc:#4fc3f7;--pg:#16212a;
  --card-background-color:#1f2b33;--ha-card-background:#1f2b33;--primary-background-color:#16212a;--secondary-background-color:#2c3a44;--primary-text-color:#e8eef2;--secondary-text-color:#b3c0c8;
  --divider-color:#40505b;--outline-color:#40505b;--primary-color:#4fc3f7;--text-primary-color:#06222e;--disabled-text-color:#7b8b95;--icon-primary-color:#e8eef2;
  --mdc-theme-surface:#1f2b33;--mdc-theme-primary:#4fc3f7;--mdc-theme-on-surface:#e8eef2;--mdc-theme-text-primary-on-background:#e8eef2;--mdc-theme-text-secondary-on-background:#b3c0c8;
  --input-fill-color:#2c3a44;--input-ink-color:#e8eef2;--input-label-ink-color:#b3c0c8;--input-idle-line-color:#7b8b95;--input-dropdown-icon-color:#b3c0c8;--mdc-select-fill-color:#2c3a44;--mdc-text-field-fill-color:#2c3a44;
  --ha-color-form-background:#2c3a44;--ha-color-form-background-hover:#364753;--ha-color-text-primary:#e8eef2;--ha-color-text-secondary:#b3c0c8;--ha-color-surface-default:#1f2b33;
  color-scheme:dark;background:var(--hc-card);color:var(--hc-text);position:sticky;bottom:0;z-index:7;max-height:46vh;overflow-y:auto;overscroll-behavior:contain;padding:12px 16px calc(16px + env(safe-area-inset-bottom,0px));display:grid;gap:14px;align-content:start;box-shadow:0 -6px 20px #0004}
@container dz (min-width:900px){.dbody.has{display:grid;grid-template-columns:minmax(0,1fr) 350px}.dbody.has .dp{position:sticky;top:calc(var(--top) + 56px);bottom:auto;height:calc(100vh - var(--top) - 56px);max-height:none;box-shadow:none}.cell{scroll-margin:calc(var(--top) + 70px) 0 20px}}
@container dz (max-width:560px){.dbar{padding:6px 4px}.dbar button{min-width:40px;padding:0 6px}.dstage{padding:20px 16px 32px}}
#dz.dkm .dp{--hc-card:#2a3944;--card-background-color:#2a3944;--ha-card-background:#2a3944;--pg:#1d2932;--hc-soft:#384955;--hc-line:#4d606d;border-top:2px solid #4fc3f7}
@container dz (min-width:900px){#dz.dkm .dbody.has .dp{border-top:0;border-left:2px solid #4fc3f7}}
.dp header{display:flex;align-items:center;gap:8px} .dp header div{flex:1;min-width:0} .dp header b{font-size:17px;line-height:1.25;display:block;overflow-wrap:anywhere} .dp header small{color:var(--hc-sub);font-size:13px}
#dz .dp header button{border:0;background:none;width:44px;height:44px;display:grid;place-items:center;margin:-6px -8px -6px 0;flex:none}
.dp .l{display:block;font-weight:600;font-size:14px;margin-bottom:5px} .dp .nt{color:var(--hc-sub);font-size:14px;line-height:1.4}
.dp input:not([type=checkbox]),.dp select,.dp textarea{background:var(--pg);font-size:16px;min-height:44px}
.dp textarea{font-size:13px;min-height:200px}
.sg{display:flex;background:var(--hc-soft);border-radius:10px;padding:3px;gap:2px} #dz .sg button{flex:1;border:0;background:none;border-radius:8px;min-height:40px;padding:3px 6px;font-size:14px;line-height:1.15}
#dz .sg button[aria-pressed=true]{background:#4d6272;font-weight:600}
.cw{display:flex;flex-wrap:wrap;gap:6px} #dz .cw button{width:44px;height:44px;border-radius:50%;border:2px solid transparent;background:none;padding:4px} .cw i{display:block;width:100%;height:100%;border-radius:50%}
#dz .cw button[aria-pressed=true]{border-color:#fff}
#dz .tg{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:44px;border:0;background:none;padding:0;text-align:left}
.tg i{width:44px;height:26px;border-radius:13px;background:#5f717d;position:relative;flex:none} .tg i::after{content:"";position:absolute;left:3px;top:3px;width:20px;height:20px;border-radius:50%;background:#fff}
.tg[aria-checked=true] i{background:#0288d1} .tg[aria-checked=true] i::after{left:21px}
.rw{display:flex;flex-wrap:wrap;gap:8px} #dz .rw .db{flex:1 1 auto}
.pk{display:grid;gap:6px} #dz .pk button{display:flex;align-items:center;gap:12px;min-height:48px;border:1px solid var(--hc-line);background:var(--pg);border-radius:10px;padding:6px 12px;text-align:left;min-width:0}
.pk span{min-width:0;overflow-wrap:anywhere} .pk small{display:block;color:var(--hc-sub);font-size:13px;line-height:1.25}
.dp details{border-top:1px solid var(--hc-line)} .dp summary{min-height:48px;display:flex;align-items:center;cursor:pointer;font-weight:600;list-style:none} .dp summary::-webkit-details-marker{display:none}
.dp summary::after{content:"";margin-left:auto;width:8px;height:8px;border:solid var(--hc-sub);border-width:0 2px 2px 0;transform:rotate(45deg)} .dp details[open]>summary::after{transform:rotate(-135deg)}
.dp #main{display:flex;flex-direction:column;gap:14px;border:0;padding:0;background:none} .dp #prev{display:block;border:0;padding:0;background:none;max-width:none} .dp #prev .pv,.dp #prev>.lbl{display:none}
.dp .hideNav [data-act=hpageBack],.dp .hideNav [data-act=hcardMove],.dp .hideNav [data-act=hcardDel]{display:none}
`;

// ---------------------------------------------------------------------------
// Gestalten: automatische Seiten (Räume und Etagen, seit 0.5.0)
// ---------------------------------------------------------------------------
//
// Hier gibt es keine einzelnen Karten in der Konfiguration: Bausteine erzeugen sie. Gespeichert wird deshalb nur,
// was vom Baustein abweicht – überall (card_options), hier (by_area) oder nur für dieses Gerät (by_entity).

const FEATURES = { light: ["Helligkeitsregler", [{ type: "light-brightness" }]], cover: ["Tasten und Position", [{ type: "cover-open-close" }, { type: "cover-position" }]], switch: ["Großer Schalter", [{ type: "toggle" }]],
  input_boolean: ["Großer Schalter", [{ type: "toggle" }]], fan: ["Geschwindigkeit", [{ type: "fan-speed" }]], climate: ["Temperatur einstellen", [{ type: "target-temperature" }]], sensor: ["Verlauf als Linie", [{ type: "trend-graph" }]],
  media_player: ["Lautstärke", [{ type: "media-player-volume-slider" }]] };
// ---------------------------------------------------------------------------
// Werkzeug „Labels zuordnen“ (seit 0.6.0): viele Geräte auf einmal mit Labels und Bereichen versehen
// ---------------------------------------------------------------------------
//
// Labels und Bereiche gehören Home Assistant. Änderungen werden gesammelt und erst auf Knopfdruck über die
// Registrierungen von HA gespeichert (entity_registry, device_registry, label_registry). Nichts wird gelöscht.

const DOMAIN_NAMES = { light: "Licht", switch: "Schalter", cover: "Rollladen", climate: "Heizung", sensor: "Messwert", binary_sensor: "Melder", media_player: "Medien", fan: "Lüfter", camera: "Kamera", lock: "Schloss", button: "Taste", number: "Einstellung", select: "Auswahl", valve: "Ventil", vacuum: "Saugroboter", input_boolean: "Helfer (an/aus)" };
const LABEL_CSS = `
.lf{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px} .lf input,.lf select{min-height:46px;border:1px solid var(--hc-line);border-radius:10px;background:var(--hc-card);color:var(--hc-text);padding:0 12px;font-size:16px} .lf input{flex:1 1 220px;min-width:0} .lf select{max-width:100%}
#dz .lf .fc{border:1px solid var(--hc-line);background:var(--hc-card);border-radius:23px;min-height:46px;padding:0 15px;font-size:14px} #dz .fc[aria-pressed=true]{background:#0277bd;color:#fff;border-color:#0277bd;font-weight:600}
.lh{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:4px 0 8px;font-size:14px;color:var(--hc-sub)}
#dz .lr{display:grid;grid-template-columns:32px minmax(0,1.4fr) minmax(0,1fr);gap:10px;align-items:center;width:100%;min-height:56px;border:0;border-top:1px solid var(--hc-line);background:none;text-align:left;padding:6px 4px;font-size:15px;overflow-wrap:anywhere} #dz .lr[aria-pressed=true]{background:color-mix(in srgb,var(--primary-color) 15%,transparent)} .lr[aria-pressed=true]>ha-icon{color:var(--primary-color)}
.lr small{display:block;color:var(--hc-sub);font-size:13px} .lls{display:flex;flex-wrap:wrap;gap:5px;justify-content:flex-end} .lls i{font-style:normal;font-size:13px;border-radius:9px;padding:2px 9px;background:var(--hc-soft)} .lls .add{background:#2e7d32;color:#fff} .lls .rem{text-decoration:line-through;opacity:.6} .lls .non{background:none;color:var(--hc-sub)}
.dtool.wide{max-width:1100px} .say{background:var(--hc-soft);border-radius:10px;padding:10px 12px;font-size:14px;line-height:1.45}
`;

class HomeCockpitLabels {
  constructor(d) { this.d = d; this.q = ""; this.f = "nolabel"; this.dom = ""; this.pick = new Set(); this.word = ""; this.area = ""; this.whole = true; this.st = this._empty(); this.hist = []; this.busy = false; this.last = null; }
  _empty() { return { l: new Map(), e: new Map(), g: new Map() }; } // l = Labels je Entität, e = Bereich je Entität, g = Bereich je Gerät
  get hass() { return this.d.ed._hass; }
  async open() { try { this.reg = await this.hass.callWS({ type: "config/label_registry/list" }); } catch (e) { this.reg = null; this.err = errText(e); } this._d = null; }
  /** Alle sichtbaren Geräte – ohne in HA ausgeblendete, Diagnose und System */
  get all() { if (this._d && this._h === this.hass) return this._d; this._h = this.hass; return (this._d = collectEntities(this.hass).filter((e) => !e.hidden && !e.category && !SYSTEM_DOMAINS.has(e.domain)).sort((a, b) => a.name.localeCompare(b.name, "de"))); }
  own(e) { return (this.hass.entities[e.entity_id] || {}).area_id || null; }
  labels(e) { return this.st.l.get(e.entity_id) || e.labels; }
  areaId(e) { const own = this.st.e.has(e.entity_id) ? this.st.e.get(e.entity_id) : this.own(e); return own || (e.device_id ? this.st.g.get(e.device_id) || ((this.hass.devices || {})[e.device_id] || {}).area_id : null) || null; }
  areaName(id) { return id ? ((this.hass.areas || {})[id] || {}).name || id : ""; }
  lname(id) { return id.startsWith("neu:") ? id.slice(4) : (asList(this.reg).find((l) => l.label_id === id) || {}).name || id; }
  changed(e) { return this.st.l.has(e.entity_id) || this.areaId(e) !== e.area_id || this.st.e.has(e.entity_id); }
  get count() { return this.all.filter((e) => this.changed(e)).length; }
  rows() {
    const w = lower(this.q).split(/\s+/).filter(Boolean);
    return this.all.filter((e) => (this.f === "all" || (this.f === "nolabel" && !e.labels.length) || (this.f === "noarea" && !e.area_id) || (this.f === "miss" && this.miss && this.miss.has(e.entity_id)) || (this.f === "mine" && this.changed(e)))
      && (!this.dom || e.domain === this.dom) && w.every((x) => lower(`${e.name} ${e.entity_id} ${this.areaName(this.areaId(e))} ${this.labels(e).map((l) => this.lname(l)).join(" ")} ${DOMAIN_NAMES[e.domain] || ""}`).includes(x)));
  }
  html(head) {
    const r = this.rows(), doms = [...new Set(this.all.map((e) => e.domain))].sort((a, b) => (DOMAIN_NAMES[a] || a).localeCompare(DOMAIN_NAMES[b] || b, "de")), MAX = 200, on = r.length && r.every((e) => this.pick.has(e.entity_id));
    if (!this.reg) return head + `<div class="nt">Die Labels lassen sich nicht lesen: ${esc(this.err || "unbekannter Fehler")}</div>`;
    return head + `<div class="lf"><input id="lb-q" value="${esc(this.q)}" placeholder="Suchen: Name, Raum, Label" aria-label="Suchen" autocomplete="off"><select id="lb-dom" aria-label="Art"><option value="">Alle Arten</option>${doms.map((x) => `<option value="${esc(x)}" ${x === this.dom ? "selected" : ""}>${esc(DOMAIN_NAMES[x] || x)}</option>`).join("")}</select>
      ${[["nolabel", "Ohne Label"], ["noarea", "Ohne Bereich"], ["miss", "Nicht zugeordnet"], ["all", "Alle"], ...(this.count ? [["mine", `Geändert (${this.count})`]] : [])].map(([v, l]) => `<button class="fc" data-l="f" data-v="${v}" aria-pressed="${this.f === v}">${l}</button>`).join("")}</div>
      <div class="lh"><span>${r.length} ${r.length === 1 ? "Gerät" : "Geräte"}, ${this.pick.size} ausgewählt</span><button class="db" data-l="all" ${r.length ? "" : "disabled"}>${on ? "Auswahl aufheben" : `Alle ${r.length} auswählen`}</button></div>
      <div>${r.slice(0, MAX).map((e) => { const cur = this.labels(e), a = this.areaId(e), p = this.pick.has(e.entity_id);
        return `<button class="lr" data-l="pick" data-v="${esc(e.entity_id)}" aria-pressed="${p}"><ha-icon icon="mdi:checkbox-${p ? "marked" : "blank-outline"}"></ha-icon><span>${esc(e.name)}<small>${esc(a ? this.areaName(a) : "ohne Bereich")}${a !== e.area_id ? " (neu)" : ""} · ${esc(e.entity_id)}</small></span><span class="lls">${e.labels.filter((l) => !cur.includes(l)).map((l) => `<i class="rem">${esc(this.lname(l))}</i>`).join("")}${cur.map((l) => `<i class="${e.labels.includes(l) ? "" : "add"}">${esc(this.lname(l))}</i>`).join("") || `<i class="non">kein Label</i>`}</span></button>`; }).join("")}</div>
      ${r.length > MAX ? `<div class="nt" style="padding:12px 0">Gezeigt werden die ersten ${MAX}. „Alle auswählen“ gilt für alle ${r.length}.</div>` : r.length ? "" : `<div class="nt" style="padding:16px 0">Nichts gefunden.</div>`}`;
  }
  panel() {
    const n = this.pick.size, c = this.count, d = this.d, dis = n && !this.busy ? "" : "disabled", areas = Object.values(this.hass.areas || {}).sort((a, b) => a.name.localeCompare(b.name, "de"));
    if (!this.reg) return "";
    return `<header><div><b>${n ? `${n} ausgewählt` : "Geräte auswählen"}</b><small>${n ? "Änderungen gelten für alle ausgewählten" : "Tippe in der Liste Geräte an"}</small></div></header>
      <div><label class="l" for="lb-w">Label</label><input id="lb-w" list="lb-ll" value="${esc(this.word)}" placeholder="vorhandenes oder neues Label" autocomplete="off"><datalist id="lb-ll">${this.reg.map((l) => `<option value="${esc(l.name)}"></option>`).join("")}</datalist></div>
      <div class="rw"><button class="db pri" data-l="add" ${dis}>Hinzufügen</button><button class="db" data-l="del" ${dis}>Entfernen</button></div>
      <div><label class="l" for="lb-a">Bereich</label><select id="lb-a"><option value="">nicht ändern</option>${areas.map((a) => `<option value="${esc(a.area_id)}" ${a.area_id === this.area ? "selected" : ""}>${esc(a.name)}</option>`).join("")}</select></div>
      ${this.area ? `<div><span class="l">Bereich setzen für</span><div class="sg" role="group"><button data-l="whole" data-v="1" aria-pressed="${this.whole}">ganzes Gerät</button><button data-l="whole" data-v="" aria-pressed="${!this.whole}">nur Ausgewählte</button></div><div class="nt" style="margin-top:6px">${this.whole ? "Alles, was zum selben Gerät gehört, zieht mit um. Üblich." : "Nur diese Einträge, der Rest des Geräts bleibt."}</div></div><button class="db" data-l="area" ${dis}>Bereich setzen</button>` : ""}
      ${c ? `<div class="say"><b>${c} ${c === 1 ? "Gerät" : "Geräte"} geändert, noch nicht gespeichert.</b><br><span id="lb-eff">${esc(this.eff || "Wirkung wird berechnet …")}</span></div><button class="db pri" data-l="save" ${this.busy ? "disabled" : ""}>${this.busy ? "Speichere …" : "In Home Assistant speichern"}</button><button class="db" data-l="drop" ${this.busy ? "disabled" : ""}>Verwerfen</button>` : this.last ? `<div class="say">${esc(this.note)}</div><button class="db" data-l="revert" ${this.busy ? "disabled" : ""}>Letztes Speichern zurücknehmen</button>` : ""}
      <div class="nt">Labels und Bereiche gehören Home Assistant. Sie wirken dort überall, auch in Automationen.</div>`;
  }
  snap() { this.hist.push({ l: new Map(this.st.l), e: new Map(this.st.e), g: new Map(this.st.g) }); if (this.hist.length > 50) this.hist.shift(); }
  undo() { const x = this.hist.pop(); if (x) { this.st = x; this.redraw(); } }
  setL(e, l) { if (l.length === e.labels.length && l.every((x) => e.labels.includes(x))) this.st.l.delete(e.entity_id); else this.st.l.set(e.entity_id, l); }
  click(t) {
    const v = t.dataset.v, sel = () => this.all.filter((e) => this.pick.has(e.entity_id)), k = t.dataset.l; if (this.busy) return;
    if (k === "f") this.f = v; if (k === "pick") { if (this.pick.has(v)) this.pick.delete(v); else this.pick.add(v); }
    if (k === "all") { const r = this.rows(), on = r.every((e) => this.pick.has(e.entity_id)); r.forEach((e) => (on ? this.pick.delete(e.entity_id) : this.pick.add(e.entity_id))); }
    if (k === "add" || k === "del") {
      const w = this.word.trim(); if (!w) { this.d.toast("Erst ein Label eintippen oder wählen."); return; }
      const hit = this.reg.find((l) => lower(l.name) === lower(w) || lower(l.label_id) === lower(w)), have = [...this.st.l.values()].flat().find((l) => lower(l) === "neu:" + lower(w)), id = hit ? hit.label_id : have || "neu:" + w;
      if (k === "del" && !hit && !have) { this.d.toast(`Ein Label „${w}“ gibt es nicht.`); return; }
      this.snap(); sel().forEach((e) => { const l = this.labels(e); this.setL(e, k === "add" ? [...new Set([...l, id])] : l.filter((x) => x !== id)); });
      if (k === "add" && !hit && !have) this.d.toast(`Das Label „${w}“ ist neu und wird beim Speichern angelegt.`);
    }
    if (k === "whole") this.whole = !!v;
    if (k === "area" && this.area) { this.snap(); sel().forEach((e) => { const own = this.own(e), dev = (this.hass.devices || {})[e.device_id];
      if (this.whole && dev) { if (dev.area_id === this.area) this.st.g.delete(e.device_id); else this.st.g.set(e.device_id, this.area); if (own) this.st.e.set(e.entity_id, null); else this.st.e.delete(e.entity_id); }
      else if (own === this.area) this.st.e.delete(e.entity_id); else this.st.e.set(e.entity_id, this.area); }); }
    if (k === "drop") { this.st = this._empty(); this.hist = []; }
    if (k === "save") { this.save(); return; } if (k === "revert") { this.revert(); return; }
    this.redraw();
  }
  input(t) {
    if (t.id === "lb-w") this.word = t.value; if (t.id === "lb-a") { this.area = t.value; this.redraw(); } if (t.id === "lb-dom") { this.dom = t.value; this.redraw(); }
    if (t.id === "lb-q") { this.q = t.value; clearTimeout(this._t); this._t = setTimeout(() => this.redraw(), 180); }
  }
  /** Neu zeichnen, ohne dass Cursor und Blätterstand verloren gehen */
  redraw() { const r = this.d.ed.shadowRoot, a = r.activeElement, id = a && /^lb-(q|w)$/.test(a.id) ? a.id : null, p = id ? a.selectionStart : 0; this.d._labelView(); if (id) { const x = r.getElementById(id); if (x) { x.focus(); x.setSelectionRange(p, p); } } this.effect(); }
  /** Was bringt es im Dashboard? Rechnet „Nicht zugeordnet“ mit den geplanten Änderungen durch */
  effect() {
    clearTimeout(this._e); this._e = setTimeout(async () => {
      const key = JSON.stringify([[...this.st.l], [...this.st.e], [...this.st.g]]), h = this.hass, cfg = this.d.cfg, lab = await loadLabels(h), miss = async (x) => new Set((await explainAll(cfg, x)).filter((e) => e.status === "missing").map((e) => e.entity_id));
      const before = await miss(h), had = this.miss; this.miss = before; if (this.f === "miss" && !had) { this.d._labelView(); }
      if (!this.count) return;
      const extra = {}; [...this.st.l.values()].flat().filter((l) => l.startsWith("neu:")).forEach((l) => { extra[lower(l.slice(4))] = l; });
      const ents = { ...h.entities }, devs = { ...h.devices }; this.st.l.forEach((l, id) => { ents[id] = { ...ents[id], labels: l }; }); this.st.e.forEach((a, id) => { ents[id] = { ...ents[id], area_id: a }; }); this.st.g.forEach((a, id) => { devs[id] = { ...devs[id], area_id: a }; });
      const after = await miss({ ...h, entities: ents, devices: devs, _labels: { ...lab, ...extra } }), plus = [...before].filter((x) => !after.has(x)).length, minus = [...after].filter((x) => !before.has(x)).length;
      if (key !== JSON.stringify([[...this.st.l], [...this.st.e], [...this.st.g]])) return;
      this.eff = plus || minus ? `Im Dashboard: ${[plus && `${plus} ${plus === 1 ? "erscheint" : "erscheinen"} neu`, minus && `${minus} ${minus === 1 ? "verschwindet" : "verschwinden"}`].filter(Boolean).join(", ")}.` : "Im Dashboard ändert sich dadurch noch nichts. Dafür braucht es eine Regel mit diesem Label.";
      const o = this.d._$("#lb-eff"); if (o) o.textContent = this.eff;
    }, 250);
  }
  async _write(st) {
    const h = this.hass, old = this._empty(), bad = [], ids = {};
    for (const l of new Set([...st.l.values()].flat().filter((x) => x.startsWith("neu:")))) try { const x = await h.callWS({ type: "config/label_registry/create", name: l.slice(4) }); ids[l] = x.label_id; } catch (e) { bad.push(`Label „${l.slice(4)}“: ${errText(e)}`); }
    for (const [dev, a] of [...st.g]) try { const was = ((h.devices || {})[dev] || {}).area_id || null; await h.callWS({ type: "config/device_registry/update", device_id: dev, area_id: a }); old.g.set(dev, was); st.g.delete(dev); } catch (e) { bad.push(`Gerät: ${errText(e)}`); }
    for (const id of new Set([...st.l.keys(), ...st.e.keys()])) {
      const l = st.l.get(id), msg = { type: "config/entity_registry/update", entity_id: id }, was = h.entities[id] || {};
      if (l) { if (l.some((x) => x.startsWith("neu:") && !ids[x])) continue; msg.labels = l.map((x) => ids[x] || x); } if (st.e.has(id)) msg.area_id = st.e.get(id);
      try { await h.callWS(msg); if (l) old.l.set(id, asList(was.labels)); if (st.e.has(id)) old.e.set(id, was.area_id || null); st.l.delete(id); st.e.delete(id); } catch (e) { bad.push(`${id}: ${errText(e)}`); }
    }
    return { old, bad };
  }
  async _run(st, done) {
    this.busy = true; this.d._labelView(); this.d._bar(); const n = new Set([...st.l.keys(), ...st.e.keys()]).size + st.g.size, { old, bad } = await this._write(st);
    _labels = null; this.d.ed._ctx = { hass: this.hass, labels: await loadLabels(this.hass) }; if (this.d._blk) this.d._blk.clear(); await this.open();
    await new Promise((r) => setTimeout(r, 700)); this._d = null; this.busy = false; this.hist = []; this.eff = ""; this.last = old.l.size || old.e.size || old.g.size ? old : null; this.note = done; if (!bad.length) this.pick.clear();
    this.redraw(); this.d._bar(); this.d.toast(bad.length ? `${bad.length} von ${n} Änderungen nicht gespeichert. ${bad[0]}` : done);
  }
  save() { const n = this.count; return this._run(this.st, `${n} ${n === 1 ? "Gerät" : "Geräte"} in Home Assistant gespeichert.`); }
  revert() { const x = this.last; this.last = null; return this._run(x, "Letztes Speichern zurückgenommen. Neu angelegte Labels bleiben in Home Assistant stehen."); }
}

const errText = (e) => (e && (e.message || e.code)) || String(e || "unbekannter Fehler");
const TOOLS = [["seiten", "Seiten und Reihenfolge", "Anordnen, öffnen, neue Seite anlegen", "file-tree-outline"], ["floors", "Etagen und Räume", "Ordnen, ein- und ausschalten, Symbol, Adresse", "home-floor-0"], ["templates", "Kartenvorlagen", "Aussehen für eine Art Gerät gestalten", "card-multiple-outline"],
  ["labels", "Labels zuordnen", "Vielen Geräten auf einmal Label und Bereich geben", "label-multiple-outline"], ["unassigned", "Nicht zugeordnet", "Geräte, die nirgends erscheinen, mit Grund", "help-box-outline"], ["import", "Aus Bestand übernehmen", "Seiten aus einem anderen Dashboard holen", "import"], ["raw", "Bauplan ansehen", "Als Text ansehen oder als Datei laden", "code-json"]];
const DEV_KIND = { phone: ["Handy", "cellphone"], tablet: ["Tablet", "tablet"], pc: ["Computer", "laptop"] }, DEV_SYS = { ios: ["iPhone / iPad", "apple"], android: ["Android", "android"], other: ["Andere", "monitor"] };
const VIEW_AS = { ipad: ["iPad", "tablet", "ios"], iphone: ["iPhone", "phone", "ios"], atab: ["Android-Tablet", "tablet", "android"], aph: ["Android-Handy", "phone", "android"], pc: ["Computer", "pc", "other"] };
/** „nur Handy · iPhone / iPad“ */
const onlyText = (o) => (o ? [asList(o.device).map((k) => (DEV_KIND[k] || [k])[0]).join(" + "), asList(o.system).map((k) => (DEV_SYS[k] || [k])[0]).join(" + ")].filter(Boolean).join(" · ") : "");
const AUTO_CSS = `
.dfor{display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center;padding:8px 10px 6px;background:var(--hc-card)} .dfor>div,.dfor>label{display:flex;align-items:center;gap:8px;font-size:14px;color:var(--hc-sub)} .dfor .sg button{padding:3px 14px!important;color:var(--hc-text)!important} #dz .dfor .sg button[aria-pressed=true]{background:#0277bd!important;color:#fff!important} .dfor select{min-height:46px;border-radius:10px;border:1px solid var(--hc-line);background:var(--hc-card);color:var(--hc-text);padding:0 10px;font-size:15px;max-width:180px}
#dz.tool>.dfor{display:none} .dstage.isphone .dcont{max-width:392px!important;border:9px solid #37474f;border-radius:34px;padding:20px 10px;background:var(--primary-background-color)} .cell.gone>hui-card,.cell.gone>.gin,.cell.gone>.dgrid,.cell.gone>.ph,.dsec.gone{opacity:.4}
.ck{display:flex;flex-wrap:wrap;gap:8px} #dz .ck button{border:1px solid var(--hc-line);background:none;border-radius:22px;min-height:44px;padding:0 13px;display:flex;align-items:center;gap:7px;font-size:14px} #dz .ck button[aria-pressed=true]{background:#0288d1;border-color:#0288d1;color:#fff;font-weight:600}
#dz .tm .lbl2{display:flex;align-items:center;gap:16px;min-height:62px;border-top:1px solid var(--hc-line);padding:6px 2px} .lbl2 span{flex:1;min-width:0} #dz .lbl2 select,#dz .lf select{width:auto;flex:none} .dfor span{white-space:nowrap} .lbl2 select{min-height:46px;border-radius:10px;border:1px solid var(--hc-line);background:var(--hc-card);color:var(--hc-text);padding:0 10px;font-size:15px}
@container dz (max-width:560px){.dfor{gap:6px 10px} .dfor>div>span,.dfor>label>span{display:none} .dfor>div{flex:1 1 230px} .dfor .sg{flex:1} .dfor .sg button{padding:3px 6px!important} .dfor select{max-width:130px} .dstage.isphone .dcont{border-width:3px;border-radius:20px;padding:16px 6px}}
#dz.tool>.dkind,#dz.tool>.dtabs{display:none} .dbar [aria-pressed=true]{background:#fff3} .dtool{max-width:860px;margin:0 auto;background:var(--hc-card);border:1px solid var(--hc-line);border-radius:14px;padding:8px 18px 20px;display:grid;grid-template-columns:minmax(0,1fr);gap:4px}
.dtool header{display:flex;align-items:center;gap:6px;min-height:56px} .dtool header b{font-size:19px;display:block} .dtool small{display:block;color:var(--hc-sub);font-size:13px;font-weight:400} #dz .dtool header button{border:0;background:none;width:44px;height:44px;display:grid;place-items:center;margin-left:-10px}
#dz .tm button{display:flex;align-items:center;gap:16px;width:100%;min-height:62px;border:0;border-top:1px solid var(--hc-line);background:none;text-align:left;font-size:16px;padding:6px 2px} #dz .tm button:disabled{opacity:.5} .dtool h3{font-size:16px;margin:18px 0 6px} .dtool .nt{color:var(--hc-sub);font-size:14px} .dtool .rw{margin-top:18px}
#dz .li .to{flex:1;min-width:0;min-height:52px;border:0;background:none;text-align:left;padding:4px 0;overflow-wrap:anywhere} #dz .li .db{padding:6px 10px} .tf{min-width:0} .tf #main{border:0;padding:0;background:none;display:flex;flex-direction:column;gap:12px;min-width:0} .tf #prev{display:none} .tf #main>div:first-child:has(>div[style*="font-size:20px"]),.tf #main>div:first-child>div[style*="font-size:20px"]{display:none} .tf table{display:block;overflow-x:auto}
@container dz (max-width:560px){#dz .dkind button{font-size:13px;padding:4px 2px;line-height:1.15}.dkind{gap:4px!important}.dtool{padding:4px 12px 16px}.dtool .li{flex-wrap:wrap;padding-bottom:8px}#dz .li .to{flex:1 1 100%}}

.dkind{display:flex;gap:6px;padding:8px 10px 0;background:var(--hc-card)} #dz .dkind button{flex:1 1 0;max-width:200px;border:0;border-radius:10px;background:var(--hc-soft);min-height:42px;font-size:14px}
#dz .dkind button[aria-pressed=true]{background:#0277bd;color:#fff;font-weight:600}
.dcol{display:grid;gap:18px;min-width:0;align-content:start} .dblk{min-width:0;border-radius:12px} .dblk.sel>.dsh{box-shadow:0 0 0 2px var(--primary-color)}
#dz .dblk .dsh{color:var(--hc-text);font-size:16px;font-weight:500} #dz .dblk .dsh.ghosted{opacity:.6;font-style:italic} .dsh small{font-weight:400;font-size:13px;color:var(--hc-sub);font-style:normal}
.cell.aff>.shd{outline:2px dashed var(--primary-color);outline-offset:1px} .cell.dim>hui-card{opacity:.5}
.tag.own{background:#7b1fa2} .dempty{grid-column:1/-1;color:var(--hc-sub);font-size:14px;padding:4px 10px}
.sg.sc button{min-height:52px!important} .sg.sc small{display:block;font-weight:400;font-size:12.5px;color:var(--hc-sub)}
.dp [data-main=block] #main{gap:12px} .dp [data-main=block] .fhead,.dp [data-main=block] .pghead,.dp [data-main=block] [data-act=delPage],.dp [data-main=block] #main>.hint,.dp [data-main=block]:not(.any) #prev>.row,.dp [data-main=block] [data-act=moveBlock],.dp [data-main=block] [data-act=switchSide],.dp [data-main=block] [data-act=delBlock]{display:none}
.dp{grid-template-columns:minmax(0,1fr)} .dp>*,.dp #main,.dp #main>*,.dp #prev{min-width:0;max-width:100%}
.dp [data-main] #main .row{flex-wrap:wrap} .li{display:flex;align-items:center;gap:8px;border-top:1px solid var(--hc-line);min-height:48px} .li span{flex:1;min-width:0;overflow-wrap:anywhere}
`;

class HomeCockpitAuto {
  constructor(dz) { this.d = dz; this.scope = "only"; this.cells = new Map(); }
  get ed() { return this.d.ed; }
  get cfg() { return this.d.cfg; }
  get pg() { return this.d.auto; }
  get room() { return this.pg.gen === "room"; }
  /** Ort für „alle hier“: Bereich bzw. Etage */
  get isPage() { return this.pg.gen === "page"; }
  get all() { return !!this.pg.all; }
  /** Baustein ohne alles, was nur einzelne Räume oder Geräte betrifft */
  house(B) { const { by_area, by_entity, extra, hide, order, by_device, ...o } = B || {}; if (by_device) o.by_device = Object.fromEntries(Object.entries(by_device).map(([k, v]) => [k, { card_options: v.card_options }])); return o; }
  /** Räume bzw. Etagen, die beim Aussehen abweichen (eigene Namen und Symbole zählen nicht) */
  odd(b) {
    const B = this.blk(b) || {}, h = this.ed._hass, out = new Set(), M = [B, ...Object.values(B.by_device || {})], room = (id) => ((h.areas || {})[areaOf(h, (h.entities || {})[id] || {})] || {}).name;
    M.forEach((m) => { Object.keys(m.by_area || {}).forEach((k) => out.add(((h.areas || {})[k] || (h.floors || {})[k] || {}).name || k)); Object.entries(m.by_entity || {}).forEach(([id, l]) => { if (Object.keys(l).some((k) => !["name", "icon"].includes(k))) out.add(b === "rooms" ? id : room(id) || id); }); }); return [...out].sort((x, y) => x.localeCompare(y, "de"));
  }
  align(b) { const B = this.blk(b); [B, ...Object.values(B.by_device || {})].forEach((m) => { delete m.by_area; Object.values(m.by_entity || {}).forEach((l) => Object.keys(l).forEach((k) => { if (!["name", "icon"].includes(k)) delete l[k]; })); }); this.tidy(B); }
  /** Raum oder Regelseite: Bausteine mit Regeln (auf der Etage sind es feste Abschnitte) */
  get rule() { return this.pg.gen !== "floor"; }
  /** Bausteine „p0“; nach Räumen gruppiert je Raum ein Feld „p0@bereich“ */
  base(b) { return String(b || "").split("@")[0]; }
  placeOf(b) { if (!this.isPage) return this.place; const id = String(b || "").split("@")[1]; return id === undefined ? null : { area_id: id, name: ((this.ed._hass.areas || {})[id] || {}).name || "Ohne Bereich" }; }
  /** Liste, Stelle und Kürzel eines Bausteins */
  at(b) { const m = this.ref(this.base(b)); return m && (m[0] === "p" ? { list: this.pageBlocks, i: m[1], pre: "p" } : { list: this.cfg.room[m[0]], i: m[1], pre: m[0] }); }
  get pageBlocks() { const p = this.cfg.pages[this.pg.p]; p.blocks = asList(p.blocks); return p.blocks; }
  get place() { return this.room ? { area_id: this.pg.area.area_id, name: this.pg.area.name } : { area_id: this.pg.floor.floor_id, name: this.pg.floor.name }; }

  // ---- Bausteine: „left0“, „right1“ im Raum; „rooms“, „open“ auf der Etage
  ref(b) { const m = /^(left|right|p)(\d+)$/.exec(b || ""); return m ? [m[1], +m[2]] : null; }
  blk(b, make) {
    const a = this.at(b); if (a) return asList(a.list)[a.i];
    const k = b === "rooms" ? "floor_rooms" : b === "open" ? "floor_open" : null; if (!k) return null;
    if (make && !this.cfg[k]) this.cfg[k] = {}; return this.cfg[k] || {};
  }
  /** Ort der Einstellungen: der Baustein selbst oder seine Abweichung für Handy bzw. Tablet */
  lay(b, make) { const B = this.blk(b, make), k = this.d.dev; if (k === "all" || !B) return B; if (make) { B.by_device = B.by_device || {}; B.by_device[k] = B.by_device[k] || {}; } return (B.by_device || {})[k] || {}; }
  /** Abweichung des Geräts, das gerade angesehen wird */
  seen(b) { const B = this.blk(b); return ((B && B.by_device) || {})[this.d.asDev.device]; }
  get devCfg() { return { ...this.cfg, _dev: this.d.asDev }; }
  key(map, b) { const p = this.placeOf(b); if (!p) return "*"; if (map && map[p.area_id] !== undefined) return p.area_id; return Object.keys(map || {}).find((k) => lower(k) === lower(p.name)) ?? p.name; }
  name(b) { const x = this.blk(b); return b === "rooms" ? "Räume" : b === "open" ? x.name || "Offen" : (x && x.name) || "(ohne Name)"; }
  cell(k) { return this.cells.get(k); }
  seq(b) { return [...this.cells.values()].filter((c) => c.b === b); }

  // ---- Aussehen schreiben: weitere Stufe räumt engere Werte dieser Kachel weg, sonst bliebe die Änderung unsichtbar
  _slot(B, scope, id, make, b) {
    if (scope === "house") { if (make && !B.card_options) B.card_options = {}; return B.card_options; }
    const f = scope === "here" ? "by_area" : "by_entity"; if (make && !B[f]) B[f] = {}; const k = scope === "here" ? this.key(B[f], b) : id;
    if (make && !B[f][k]) B[f][k] = {}; return (B[f] || {})[k];
  }
  /** all: gilt unabhängig von „Gestalten für“ auf allen Geräten (z. B. „Anzeigen auf“) */
  set(patch, scope = this.scope, all = false) {
    const c = this.cell(this.d.sel.k); if (!c) return; const base = all || this.d.dev === "all";
    if (c.extra) { this.exSet(c.extra.card, patch, all); return; }
    const B = this.blk(c.b, true), L = base ? B : this.lay(c.b, true), t = this._slot(L, scope, c.id, true, c.b);
    for (const [k, v] of Object.entries(patch)) if (k === "grid_options" && v) t[k] = { ...(t[k] || {}), ...v }; else t[k] = v;
    const drop = (s) => { if (!s) return; for (const [k, v] of Object.entries(patch)) { if (k === "grid_options" && v && s[k]) { Object.keys(v).forEach((g) => delete s[k][g]); if (!Object.keys(s[k]).length) delete s[k]; } else delete s[k]; } };
    const slot = (M, sc, id) => this._slot(M, sc, id, false, c.b);
    if (!this.all) { if (scope !== "only") drop(slot(L, "only", c.id)); if (scope === "house") drop(slot(L, "here")); }
    const V = base && this.seen(c.b); if (V) (this.all ? ["house"] : ["only", "here", "house"]).forEach((x) => drop(slot(V, x, c.id))); // sonst bliebe die Änderung auf dem angesehenen Gerät unsichtbar
    // Was ohnehin gilt, nicht noch einmal speichern – sonst hieße die Karte „eigen“, obwohl nichts abweicht
    const under = (M, id) => [...(scope === "house" ? [] : [M.card_options]), ...(scope === "only" ? [slot(M, "here")] : [])], eff = (x) => mergeLook(x.base || {}, ...(base ? [] : this.all ? [B.card_options] : [B.card_options, slot(B, "here"), slot(B, "only", x.id)]), ...under(L)), peers = scope === "only" ? [c] : this.seq(c.b).filter((x) => x.base);
    const idle = (v, f) => peers.every((x) => JSON.stringify(f(eff(x)) ?? null) === JSON.stringify(v ?? null));
    for (const k of Object.keys(patch)) {
      if (k === "grid_options" && t[k]) { for (const g of Object.keys(t[k])) if (idle(t[k][g], (e) => (e.grid_options || {})[g])) delete t[k][g]; if (!Object.keys(t[k]).length) delete t[k]; }
      else if (k in t && idle(t[k], (e) => e[k])) delete t[k];
    }
    this.tidy(B);
  }
  /** Feste Karte ändern: für alle Geräte oder als Abweichung */
  exSet(card, patch, all = false) {
    if (all || this.d.dev === "all") { const n = mergeLook(card, patch); Object.keys(card).forEach((k) => delete card[k]); Object.assign(card, n); this.d.clearDev(card, Object.keys(patch)); return; }
    const k = this.d.dev; this.d.putDev(card, k, mergeLook(noOwn(mergeLook(card, (card.hc_device || {})[k])), patch));
  }
  tidy(B) {
    for (const f of ["by_area", "by_entity", "extra"]) { if (!B[f]) continue; for (const k of Object.keys(B[f])) if (!B[f][k] || !Object.keys(B[f][k]).length) delete B[f][k]; if (!Object.keys(B[f]).length) delete B[f]; }
    if (B.by_device) { for (const k of Object.keys(B.by_device)) { this.tidy(B.by_device[k]); if (!Object.keys(B.by_device[k]).length) delete B.by_device[k]; } if (!Object.keys(B.by_device).length) delete B.by_device; }
    for (const f of ["include", "hide", "order"]) if (B[f] && !B[f].length) delete B[f]; if (B.card_options && !Object.keys(B.card_options).length) delete B.card_options;
  }
  extras(b, make) { const B = this.blk(b, make); if (make) { B.extra = B.extra || {}; const k = this.key(B.extra, b); return (B.extra[k] = asList(B.extra[k])); } return B && B.extra ? asList(B.extra[this.key(B.extra, b)]) : []; }
  /** Sichtbare Reihenfolge übernehmen: Geräte in `order`, feste Karten hängen an ihrem Vorgänger */
  writeSeq(b, ids, xs) {
    if (this.d.dev !== "all") { const L = this.lay(b, true), all = ids.filter((i) => i !== null), cur = new Set(all); L.order = [...asList(L.order).filter((i) => !cur.has(i)), ...all]; this.tidy(this.blk(b)); return; }
    const V = this.seen(b); if (V) delete V.order; // das angesehene Gerät folgt wieder der gemeinsamen Reihenfolge
    const B = this.blk(b, true), x = new Map(xs.map((e) => [e.id, e])), items = ids.filter((i) => i !== null && !x.has(i)), cur = new Set(items);
    if (b === "rooms") {
      const all = this.pg.floor.areas.map((a) => a.name), mine = [...items, ...all.filter((n) => !cur.has(n))], low = new Set(mine.map(lower)), areas = this.ed._hass.areas || {};
      this.cfg.area_order = [...asList(this.cfg.area_order).filter((n) => !low.has(lower((areas[n] || {}).name || n))), ...mine];
    } else B.order = [...asList(B.order).filter((i) => !cur.has(i)), ...items];
    const list = this.extras(b, true); list.length = 0; ids.forEach((i, n) => { const e = x.get(i); if (e) { e.after = n ? ids.slice(0, n).reverse().find((p) => p !== null) ?? null : "^"; if (e.after === null) delete e.after; list.push(e); } });
    this.tidy(B);
  }
  xid() { const have = JSON.stringify(this.cfg); let n = 1; while (have.includes(`"karte-${n}"`)) n++; return `karte-${n}`; }

  // ---- Bühne
  async _build() {
    const h = this.ed._hass, out = [], cfg = this.devCfg, gone = (B, r) => { const x = asList(((B.by_device || {})[cfg._dev.device] || {}).hide); return [...r.hidden, ...r.hits.filter((e) => x.includes(e.entity_id))]; };
    if (this.room && this.all) {
      const hrMap = await loadHomeRhythm(h), all = collectEntities(h), rooms = buildLayout(cfg, h).floors.flatMap((f) => f.areas.filter((a) => !a.hand)).map((a) => (h.areas || {})[a.area_id]), plans = rooms.map((a) => ({ a, p: planRoom(cfg, a, this.ed._ctx, all, hrRoomFor(cfg, hrMap, a)) })); this.plan = plans[0].p; this.stat = { rooms: rooms.length, n: {} };
      for (const side of ["left", "right"]) { const col = { side, blocks: [] }; out.push(col); const off = side === "left" ? 0 : this.plan.left.length;
        for (const [i, B] of asList(cfg.room[side]).entries()) { const b = side + i, H = this.house(B), hits = plans.map(({ a, p }) => ({ a, l: (p.result[off + i] || { hits: [] }).hits })).filter((x) => x.l.length), ex = [...hits.map((x) => ({ a: x.a, e: x.l[0] })), ...hits.flatMap((x) => x.l.slice(1).map((e) => ({ a: x.a, e })))].slice(0, B.card === "entities" ? 1 : 2); this.stat.n[b] = hits.length; const cells = [];
          for (const { a, e } of ex) (await blockCells(H, [e], a, cfg)).forEach((c, n) => cells.push({ ...c, b, k: `${b}|${c.id ?? "#" + n}`, hits: c.id ? null : [e] })); col.blocks.push({ b, B, hidden: [], cells }); } }
    } else if (this.room) {
      const hrMap = await loadHomeRhythm(h), area = (h.areas || {})[this.pg.area.area_id]; if (!area) return [];
      const plan = planRoom(cfg, area, this.ed._ctx, collectEntities(h), hrRoomFor(cfg, hrMap, area)); this.plan = plan;
      const hand = byArea(cfg.room_cards, area) || {}, fixed = (cards, tag, b) => devList({ cards: asList(cards) }, cfg._dev).map((card, i) => ({ k: `${b}|${i}`, b, id: null, card, tag, lock: true }));
      for (const side of ["left", "right"]) {
        const col = { side, blocks: [] }; out.push(col);
        if (side === "left" && hand.before) col.blocks.push({ b: "_before", lock: true, cells: fixed(hand.before, "im Bauplan", "_before") });
        if (side === "right" && plan.hr) col.blocks.push({ b: "_hr", lock: true, cells: fixed([(await cardAvailable("home-rhythm-card")) ? hrCardConf(cfg, area, "tablet") : { type: "markdown", content: "HomeRhythm-Karte ist nicht geladen." }], "HomeRhythm", "_hr") });
        const off = side === "left" ? 0 : plan.left.length;
        for (const [i, B] of asList(cfg.room[side]).entries()) {
          const r = plan.result[off + i], b = side + i; if (!r) continue;
          col.blocks.push({ b, B, hidden: gone(B, r), cells: (await blockCells(B, r.hits, area, cfg)).map((c, n) => ({ ...c, b, k: `${b}|${c.id ?? "#" + n}`, hits: c.id ? null : r.hits })) });
        }
        if (side === "right" && hand.after) col.blocks.push({ b: "_after", lock: true, cells: fixed(hand.after, "im Bauplan", "_after") });
      }
    } else if (this.isPage) {
      const all = collectEntities(h).filter((e) => !excludedWhy(e, cfg)), blocks = this.pageBlocks, { result } = assignBlocks(all, blocks, this.ed._ctx), areas = h.areas || {}; this.plan = { ents: all };
      const cells = async (B, hits, area, b) => (await blockCells(B, hits, area, cfg)).map((c, n) => ({ ...c, b, k: `${b}|${c.id ?? "#" + n}`, hits: c.id ? null : hits }));
      for (const [i, B] of blocks.entries()) {
        const { hits } = result[i], hidden = gone(B, result[i]), nm = (id) => (areas[id] || {}).name || "";
        if (B.group_by === "area" && hits.length) {
          const ids = [...new Set(hits.map((e) => e.area_id || ""))].sort((x, y) => (nm(x) || "~").localeCompare(nm(y) || "~", "de"));
          for (const id of ids) { const b = `p${i}@${id}`; out.push({ blocks: [{ b, B, hidden, title: nm(id) || "Ohne Bereich", cells: await cells(B, hits.filter((e) => (e.area_id || "") === id), areas[id] || null, b) }] }); }
        } else out.push({ blocks: [{ b: "p" + i, B, hidden, cells: await cells(B, hits, null, "p" + i) }] });
      }
    } else {
      const f = await floorCells(this.all ? { ...cfg, floor_rooms: this.house(cfg.floor_rooms), floor_open: this.house(cfg.floor_open) } : cfg, this.pg.floor, h), mk = (b, l) => ({ b, B: this.blk(b), cells: l.map((c) => ({ ...c, b, k: `${b}|${c.id}` })) });
      out.push({ side: "left", blocks: [mk("rooms", f.rooms)] }); if (cfg.floor_openings !== false) out.push({ side: "right", blocks: [mk("open", f.open)] });
    }
    return out;
  }
  async stage() {
    const d = this.d, stamp = (d._stamp = (d._stamp || 0) + 1), cols = await this._build(); if (stamp !== d._stamp || !d.active || !d.auto) return;
    d._old = d.pool; d.pool = new Map(); d.live = new Set(); this.cells = new Map(); this.n = null; this.cols = cols;
    d._$(".dstage").classList.toggle("all", this.all); const n = (d.nCols = d._cols()), box = document.createElement("div"); box.className = "dcont"; box.style.gridTemplateColumns = `repeat(${n},minmax(0,1fr))`; box.style.maxWidth = n * 500 + (n - 1) * 32 + "px";
    for (const col of cols) {
      const c = document.createElement("div"); c.className = "dcol"; if (this.all && this.room) c.dataset.l = "col:" + col.side; box.appendChild(c);
      for (const x of col.blocks) {
        const el = document.createElement("section"); el.className = "dblk"; el.dataset.b = this.base(x.b);
        if (!x.lock) el.innerHTML = `<button class="dsh${x.B.heading === false || x.B.card === "entities" ? " ghosted" : ""}" data-d="blk" data-b="${this.base(x.b)}"><span>${x.title ? esc(x.title) + ` <small>${esc(this.name(x.b))}</small>` : esc(this.rule || x.b === "open" ? this.name(x.b) : this.pg.title)}${x.B.card === "entities" ? " <small>Titel steht in der Karte</small>" : x.B.heading === false ? " <small>ohne Überschrift</small>" : ""}</span>${this.all && this.stat && this.room ? `<small>in ${this.stat.n[x.b] || 0} von ${this.stat.rooms} Räumen</small>` : ""}<ha-icon icon="mdi:pencil" style="--mdc-icon-size:18px"></ha-icon>${this.all && this.room ? `<span class="bgrip" data-bg><ha-icon icon="mdi:drag"></ha-icon></span>` : ""}</button>`;
        const g = document.createElement("div"); g.className = "dgrid"; if (!x.lock && !this.all) g.dataset.l = x.b; el.appendChild(g); c.appendChild(el);
        x.cells.forEach((cell) => { this.cells.set(cell.k, cell); g.appendChild(this._cell(cell)); });
        if (!x.lock && !x.cells.length) g.insertAdjacentHTML("beforeend", `<div class="dempty">${this.all ? "In keinem Raum passt ein Gerät." : this.room ? "Hier passt kein Gerät dieses Raums. Der Abschnitt wird ausgeblendet." : this.rule ? "Kein Gerät passt zur Regel. Der Abschnitt wird ausgeblendet." : "Nichts vorhanden."}</div>`);
        if (!x.lock && !this.all && (x.cells.length || !this.rule)) g.insertAdjacentHTML("beforeend", `<button class="dadd" data-d="add" data-l="${x.b}"><ha-icon icon="mdi:plus"></ha-icon>Karte</button>`);
      }
      if (this.room) c.insertAdjacentHTML("beforeend", `<div><button class="db" data-d="ablk" data-side="${col.side}"><ha-icon icon="mdi:plus"></ha-icon>Baustein</button></div>`);
    }
    if (this.isPage) box.insertAdjacentHTML("beforeend", `<div class="dcol"><div><button class="db" data-d="ablk" data-side="p"><ha-icon icon="mdi:plus"></ha-icon>Baustein</button></div></div>`);
    d._$(".dstage").replaceChildren(box); d._sizes(); const s = d.sel;
    if (s && ((s.k && !this.cells.has(s.k)) || ((s.b || s.b2) && !this.blk(s.b || s.b2)))) { d.sel = null; d._panel(); }
    this.mark(); clearTimeout(d._s2); d._s2 = setTimeout(() => d._sizes(), 500);
  }
  _cell(x) {
    const e = document.createElement("div"), B = this.blk(x.b); e.className = "cell"; e.dataset.k = x.k; e.dataset.g = "1"; e._conf = x.card;
    if (isPopupCard(x.card)) e.innerHTML = `<div class="ph"><b>Pop-up</b><div class="small">hier nur als Platzhalter</div></div>`; else e.appendChild(this.d._el(x.card));
    const dk = this.d.asDev.device, V = !x.lock && this.seen(x.b), devOwn = x.extra ? (x.extra.card.hc_device || {})[dk] : V && x.id && (V.by_entity || {})[x.id];
    const own = x.id && !x.extra && ((B.by_entity || {})[x.id] || asList(B.include).includes(x.id)), st = x.id && B && (x.b === "open" ? "on" : B.visible_state);
    if (st !== undefined && st !== null && x.id && !x.extra) { const now = (this.ed._hass.states[x.id] || {}).state; e.classList.toggle("dim", now !== String(st)); }
    e.classList.toggle("gone", !showsOn(x.only, this.d.asDev));
    const tag = x.tag ? ["c", x.tag] : x.only ? ["c", "nur " + onlyText(x.only)] : devOwn ? ["own", `am ${DEV_KIND[dk][0]} anders`] : x.extra ? ["c", "fest"] : st !== undefined && st !== null && x.id ? ["c", x.b === "open" ? "nur wenn offen" : `nur wenn „${st}“`] : own ? ["own", "eigen"] : null;
    if (tag) e.insertAdjacentHTML("beforeend", `<span class="tag ${tag[0]}">${esc(tag[1])}</span>`);
    e.insertAdjacentHTML("beforeend", `<div class="shd" tabindex="0" role="button" aria-label="${esc(this.label(x))}"></div>${x.lock || (!x.id && !x.extra) ? "" : `${this.all ? "" : `<span class="grip" data-grip></span>`}<span class="rs" data-rs></span>`}`);
    return e;
  }
  label(x) { return x.tag === "HomeRhythm" ? "HomeRhythm-Karte" : x.id && !x.extra && !this.room && x.b === "rooms" ? x.id : this.d.label(x.card); }
  same(x, house) {
    if (x.extra || !x.id) return 1; if (!house) return this.seq(x.b).filter((c) => c.id && !c.extra).length;
    if (this.isPage) return [...this.cells.values()].filter((c) => this.base(c.b) === this.base(x.b) && c.id && !c.extra).length;
    if (this.n && this.n[x.b] !== undefined) return this.n[x.b]; this.n = this.n || {}; const h = this.ed._hass, { floors } = buildLayout(this.cfg, h), all = collectEntities(h); let n = 0;
    if (!this.room) n = floors.filter((f) => !f.hand).reduce((s, f) => s + (x.b === "rooms" ? f.areas.length : all.filter((e) => f.areas.some((a) => a.area_id === e.area_id) && e.domain === "binary_sensor" && ["window", "door", "opening"].includes(e.device_class) && !excludedWhy(e, this.cfg)).length), 0);
    else { const [side, i] = this.ref(x.b), at = (side === "left" ? 0 : this.plan.left.length) + i; floors.forEach((f) => f.areas.filter((a) => !a.hand).forEach((a) => { n += planRoom(this.cfg, a, this.ed._ctx, all, hrRoomFor(this.cfg, _hrNow(), a)).result[at].hits.length; })); }
    return (this.n[x.b] = n);
  }
  mark() {
    const q = (s) => this.d.dz.querySelectorAll(s), s = this.d.sel; q(".sel,.aff").forEach((x) => x.classList.remove("sel", "aff")); if (!s) return;
    if (s.k) { const el = [...q(".cell[data-k]")].find((c) => c.dataset.k === s.k), c = this.cell(s.k); if (el) { el.classList.add("sel"); this.d._size(el); }
      if (c && c.id && !c.extra && this.scope !== "only") q(".cell[data-k]").forEach((e) => { const o = this.cell(e.dataset.k); if (o && (this.scope === "house" ? this.base(o.b) === this.base(c.b) : o.b === c.b) && o.id && !o.extra && o !== c) e.classList.add("aff"); }); }
    if (s.b) q(`.dblk[data-b="${s.b}"]`).forEach((x) => x.classList.add("sel"));
  }

  // ---- Feld
  panel() {
    const s = this.d.sel, d = this.d;
    if (s.page && this.isPage) { const pg = this.cfg.pages[this.pg.p]; return d._head("Seite einstellen", "Regelseite") + `<div data-main="block"></div>` + d._sg("pcol", "Spalten auf breitem Bildschirm", [1, 2, 3, 4].map((x) => [x, x]), +pg.max_columns || +this.cfg.max_columns || 3)
      + `<div><span class="l">Diese Seite</span><div class="rw">${d._b("apmv", "arrow-up", "Weiter nach vorne", 'data-n="-1"')}${d._b("apmv", "arrow-down", "Weiter nach hinten", 'data-n="1"')}${d._b("apdup", "content-duplicate", "Duplizieren")}${d._b("apdel", "delete-outline", "Entfernen")}</div></div>` + this._hiddenList(); }
    if (s.page) return d._head("Seite einstellen", this.room ? "Automatisch, gilt für alle Räume" : "Automatisch, gilt für alle Etagen") + `<div class="nt">Name und Symbol kommen aus Home Assistant (Bereiche und Etagen). Eigene Pfade und die Auswahl der Etagen findest du über das Zahnrad unter „Etagen und Räume“.</div>`
      + d._sg("amc", "Spalten auf breitem Bildschirm", [1, 2, 3, 4].map((x) => [x, x]), +this.cfg.max_columns || 2)
      + (this.room ? "" : `<button class="tg" role="switch" aria-checked="${this.cfg.floor_openings !== false}" data-d="aopen">Offene Fenster und Türen zeigen<i></i></button>`) + this._hiddenList();
    if (s.b) return this._pBlk(s.b);
    if (s.ent) return this._pRow(s);
    const x = this.cell(s.k); if (!x) return ""; if (x.lock) return d._head(this.label(x), "Kommt automatisch") + (x.tag === "HomeRhythm" ? `<div class="nt">Die Karte erscheint, weil HomeRhythm diesen Raum kennt. Thermostate und ihre Geräte zeigt sie selbst. Abschalten kannst du sie über das Zahnrad unter „Etagen und Räume“.</div>` : `<div class="nt">Diese Karte steht als „room_cards“ im Bauplan und lässt sich hier noch nicht ändern.</div>`);
    if (!x.id && !x.extra) return this._pList(x);
    return this._pCell(x);
  }
  _hiddenList() {
    const seen = new Set(), l = this.rule ? (this.cols || []).flatMap((c) => c.blocks).flatMap((b) => asList(b.hidden).map((e) => [this.base(b.b), e.entity_id, e.name])).filter((x) => !seen.has(x[0] + x[1]) && seen.add(x[0] + x[1])) : [["rooms", "floor_rooms"], ["open", "floor_open"]].flatMap(([b, k]) => [...new Set([...asList((this.cfg[k] || {}).hide), ...asList((this.seen(b) || {}).hide)])].map((i) => [b, i, ((this.ed._hass.states[i] || {}).attributes || {}).friendly_name || i]));
    return l.length ? `<div><span class="l">Ausgeblendet</span>${l.map(([b, i, n]) => `<div class="li"><span>${esc(n)}</span><button class="db" data-d="ashow" data-b="${b}" data-v="${esc(i)}">Zeigen</button></div>`).join("")}</div>` : "";
  }
  _scope(x) {
    if (this.all) { const o = this.odd(x.b); return `<div class="say">Gilt für <b>${this.room ? "alle Räume" : "alle Etagen"}</b>.${o.length ? ` ${esc(o.join(", "))} ${o.length === 1 ? "weicht" : "weichen"} ab und ${o.length === 1 ? "bleibt" : "bleiben"} so.` : ""}</div>`; }
    const T = this.isPage ? ["Nur diese", "Dieser Raum", "Alle hier"] : this.room ? ["Nur diese", "Alle hier", "Alle im Haus"] : x.b === "rooms" ? ["Nur dieser", "Diese Etage", "Alle Etagen"] : ["Nur dieses", "Diese Etage", "Alle Etagen"], n = [1, this.same(x), this.same(x, true)], lv = this.isPage && !this.placeOf(x.b) ? ["only", "house"] : ["only", "here", "house"], w = (k) => (k === 1 ? "Karte" : "Karten");
    const M = this.lay(x.b), own = (M.by_entity || {})[x.id], sty = own && Object.keys(own).some((k) => !["name", "icon"].includes(k)), oth = this.scope === "only" ? 0 : this.seq(x.b).filter((c) => c.id !== x.id && Object.keys((M.by_entity || {})[c.id] || {}).some((k) => !["name", "icon"].includes(k))).length;
    return `<div><span class="l">Änderungen gelten für</span><div class="sg sc" role="group">${lv.map((v) => { const i = ["only", "here", "house"].indexOf(v); return `<button data-d="ascope" data-v="${v}" aria-pressed="${this.scope === v}">${T[i]}<small>${n[i]} ${w(n[i])}</small></button>`; }).join("")}</div>
      ${oth ? `<div class="nt" style="margin-top:6px">${oth === 1 ? "Eine Karte hat" : oth + " Karten haben"} eigene Einstellungen. Die bleiben erhalten.</div>` : ""}${this.scope !== "only" && sty ? `<button class="db" style="margin-top:8px;width:100%" data-d="aspread">Aussehen dieser Karte für alle übernehmen</button>` : ""}</div>`;
  }
  _pCell(x) {
    const d = this.d, c = x.card, st = String(c.type), dom = String(c.entity || "").split(".")[0], auto = !x.extra, fe = FEATURES[dom], room = !this.room && x.b === "rooms" && auto, B = this.lay(x.b), inc = asList(this.blk(x.b).include).includes(x.id), dv = this.d.dev !== "all", dOwn = dv && (auto ? (B.by_entity || {})[x.id] : (x.extra.card.hc_device || {})[this.d.dev]);
    const cell = [...d.dz.querySelectorAll(".cell[data-k]")].find((e) => e.dataset.k === x.k), fn = ((this.ed._hass.states[c.entity] || {}).attributes || {}).friendly_name || "";
    return d._head(this.label(x), auto ? `${room ? "Raumknopf" : cardName(st)}, automatisch eingefügt` : `${cardName(st)}, fest nur auf dieser Seite`) + (auto ? this._scope(x) : typeof c.entity === "string" ? `<div><span class="l">Gerät</span><button class="db" style="width:100%" data-d="ent"><ha-icon icon="mdi:swap-horizontal"></ha-icon>${esc(fn || c.entity)}</button></div>` : "")
      + d._onlyForm(x.only) + d._sizeCtl(c, cell && cell.querySelector(":scope>hui-card"), !auto && c.grid_options)
      + (st === "tile" ? `<div><span class="l">Farbe</span><div class="cw">${TILE_COLORS.map(([v, l]) => `<button data-d="color" data-v="${v}" aria-pressed="${(c.color || "") === v}" aria-label="${l}" title="${l}"><i style="background:${v === "primary" ? "#009ac7" : v ? `var(--${v}-color)` : "conic-gradient(#f5a300 50%,#78868e 0)"}"></i></button>`).join("")}</div></div>` : "")
      + (st === "tile" ? d._tg("!hide_state", "Zustand anzeigen", !c.hide_state) + d._tg("vertical", "Symbol über dem Text", c.vertical) + (fe && !room ? d._tg("features", fe[0], asList(c.features).length) : "") : "")
      + (this.all ? "" : d._in("name:name", `Name${auto ? " (nur diese Karte)" : ""}`, auto ? ((B.by_entity || {})[x.id] || {}).name : c.name, "text", auto ? this._autoName(x) : fn) + (["tile", "button", "sensor", "custom:bubble-card"].includes(st) || "icon" in c ? `<div><span class="l">Symbol${auto ? " (nur diese Karte)" : ""}</span><div data-icon></div></div>` : "")
      + `<div><span class="l">Platz</span><div class="rw">${d._b("mv", "arrow-up", "Früher", 'data-n="-1"')}${d._b("mv", "arrow-down", "Später", 'data-n="1"')}${d._b("dup", "content-duplicate", "Duplizieren")}${d._b("cpy", "content-copy", "Kopieren nach …")}${auto ? d._b("ahide", "eye-off-outline", "Ausblenden") : d._b("del", "delete-outline", "Entfernen")}</div></div>`)
      + (this.all ? "" : dv ? (dOwn ? d._b("areset", "restore", "Wieder wie auf allen Geräten") : "") : auto && ((B.by_entity || {})[x.id] || inc) ? d._b("areset", "restore", "Wieder automatisch gestalten") : "")
      + `<details data-det="ha"><summary>Alle Einstellungen dieser Karte</summary>${auto ? `<div class="nt" style="margin-bottom:8px">${this.all ? "Gilt überall. Name und Symbol änderst du beim einzelnen Gerät." : "Gilt für die Auswahl oben. Das Gerät selbst kommt aus der Regel."}</div>` : ""}<div data-ha></div></details>`
      + (auto && !this.all ? `<details><summary>Warum ist diese Karte hier?</summary><div class="nt" style="margin-bottom:10px">${this._why(x)}</div>${this.rule ? `<button class="db" data-d="blk" data-b="${x.b}"><ha-icon icon="mdi:filter-variant"></ha-icon>Regel und Kartenart ändern</button>` : ""}</details>` : "");
  }
  _autoName(x) { const c = { ...x.card }; if (!this.room && x.b === "rooms") return x.id; const e = this.plan && this.plan.ents.find((q) => q.entity_id === x.id); return (e && shortName(e.name, (this.placeOf(x.b) || {}).name, this.cfg.shorten_names !== false)) || (e && e.name) || ((this.ed._hass.states[c.entity] || {}).attributes || {}).friendly_name || ""; }
  _why(x) {
    if (!this.rule) return x.b === "rooms" ? `Der Bereich „${esc(x.id)}“ gehört in Home Assistant zur Etage „${esc(this.pg.title)}“.` : "Fenster oder Tür auf dieser Etage. Sichtbar nur, solange offen.";
    const B = this.blk(x.b); if (asList(B.include).includes(x.id)) return `Von dir in den Baustein „${esc(B.name)}“ gezogen.`;
    return `Baustein „${esc(B.name)}“<br>${asList(B.any).map((g) => Object.entries(g).map(([k, v]) => esc(`${(CRITERIA.find((c) => c[0] === k) || [k, k])[1]} = ${listText(v)}`)).join(" UND ")).join("<br>ODER ") || "alle Geräte"}${this.room ? `<br>UND Bereich = ${esc(this.pg.area.name)}` : ""}`;
  }
  _pList(x) {
    const d = this.d, B = this.blk(x.b), per = B.card === "entities";
    return d._head(this.name(x.b), B.card === "home-rhythm" ? "HomeRhythm-Karte" : "Eine Karte für alle Geräte") + (per ? `<div class="nt">In einer Liste haben alle Zeilen dieselbe Größe. Für eigene Größen und Farben mach daraus einzelne Kacheln.</div>${d._b("atiles", "view-grid-outline", this.room ? "In Kacheln umwandeln (alle Räume)" : "In Kacheln umwandeln")}
      <div><span class="l">Zeilen</span><div class="pk">${asList(x.hits).map((e) => `<button data-d="arow" data-b="${x.b}" data-v="${esc(e.entity_id)}"><span>${esc(((B.by_entity || {})[e.entity_id] || {}).name || shortName(e.name, (this.placeOf(x.b) || {}).name, this.cfg.shorten_names !== false) || e.name)}</span></button>`).join("")}</div></div>` : "")
      + `<button class="db" data-d="blk" data-b="${x.b}"><ha-icon icon="mdi:filter-variant"></ha-icon>Regel und Kartenart ändern</button>`;
  }
  _pRow(s) {
    const d = this.d, B = this.blk(s.b2), e = (this.ed._hass.states[s.ent] || { attributes: {} }).attributes.friendly_name || s.ent, o = { ...(B.by_entity || {})[s.ent], ...(this.lay(s.b2).by_entity || {})[s.ent] };
    return d._head(o.name || e, `Zeile in „${B.name}“`, 1) + d._in("row:name", "Name", o.name, "text", e) + `<div><span class="l">Symbol</span><div data-icon="row"></div></div>
      <div><span class="l">Platz in der Liste</span><div class="rw">${d._b("armv", "arrow-up", "Früher", 'data-n="-1"')}${d._b("armv", "arrow-down", "Später", 'data-n="1"')}${d._b("ahide", "eye-off-outline", "Ausblenden")}</div></div>`;
  }
  _pBlk(b) {
    const d = this.d, B = this.blk(b); if (!B) return ""; const hd = `<button class="tg" role="switch" aria-checked="${B.heading !== false}" data-d="abhead">Überschrift zeigen<i></i></button>`, od = this.isPage ? [] : this.odd(b), odd = !od.length ? "" : `<div class="say"><b>${esc(od.join(", "))} ${od.length === 1 ? "weicht" : "weichen"} ab.</b> Dort hast du ein eigenes Aussehen eingestellt.</div>${this.all ? d._b("aalign", "format-align-justify", "An die Vorlage angleichen") : ""}`;
    if (!this.rule) return d._head(b === "rooms" ? "Raumknöpfe" : this.name(b), "Gilt für alle Etagen") + (b === "open" ? d._in("blk:name", "Überschrift", B.name, "text", "Offen") : "") + hd + `<div class="nt">${b === "rooms" ? "Ein Knopf für jeden Raum der Etage. Welche Etagen es gibt, stellst du über das Zahnrad ein." : "Fenster und Türen dieser Etage, nur solange sie offen sind."}</div>` + odd + this._hiddenList();
    return d._head(B.name || "(ohne Name)", this.room ? "Baustein, gilt für alle Räume" : "Baustein auf dieser Seite") + (B.shared && / \(Kopie\)$/.test(B.name || "") ? `<div class="nt">Die Kopie zeigt dieselben Geräte noch einmal. Kartenart oder Regel kannst du hier ändern.</div>` : "")
      + `<div><span class="l">Platz</span><div class="rw">${d._b("abmv", "arrow-up", "Nach oben", 'data-n="-1"')}${d._b("abmv", "arrow-down", "Nach unten", 'data-n="1"')}${this.room ? d._b("abside", "arrow-left-right", "Andere Spalte") : ""}${d._b("abdup", "content-duplicate", "Duplizieren")}${d._b("abdel", "delete-outline", "Entfernen")}</div></div>`
      + odd + d.R.html() + (B.card === "template" && (this.cfg.templates || {})[B.template] ? d._b("agotpl", "palette-outline", `Vorlage „${esc(this.cfg.templates[B.template].label)}“ gestalten`) : "") + this._hiddenList() + `<div data-main="block" class="${d.R.old ? "showold" : ""}${this.all ? " any" : ""}"></div>`;
  }

  // ---- Bausteine des Editor-Tabs und von HA einsetzen
  mount(p) {
    const d = this.d, ed = this.ed, s = d.sel, m = p.querySelector("[data-main=block]");
    if (m) { const [side, i] = this.ref(this.base(s.b)) || []; if (this.isPage) ed._sel = s.page ? { kind: "page", p: this.pg.p } : { kind: "pblock", p: this.pg.p, i }; else { ed._sel = { kind: "room", side, i }; ed._sampleArea = this.all ? null : this.pg.area.area_id; } m.append(ed._root.querySelector("#main"), ed._root.querySelector("#prev")); d._mainIn = true; ed._renderMain(); if (s.page) ed._root.querySelector("#prev").innerHTML = ""; else ed._renderPreview(); }
    const ic = p.querySelector("[data-icon]");
    if (ic) {
      const row = ic.dataset.icon === "row", x = row ? null : this.cell(s.k), cur = row ? ((this.blk(s.b2).by_entity || {})[s.ent] || {}).icon : x.card.icon;
      d._picker(ic, cur, (v) => { if (row) this._rowSet("icon", v); else if (x.extra) this.exSet(x.extra.card, { icon: v || null }); else { this.set({ icon: v || null }, "only"); if (!v) this._clean(x, "icon"); } d.changed("icon", false); });
    }
    const de = p.querySelector("[data-det=ha]"); if (de) de.addEventListener("toggle", () => { if (de.open && !de._on) { de._on = true; this._ha(de.querySelector("[data-ha]"), s.k); } });
  }
  _clean(x, k) { const o = (this.lay(x.b).by_entity || {})[x.id]; if (o) { delete o[k]; this.tidy(this.blk(x.b)); } }
  _rowSet(k, v) { const s = this.d.sel, B = this.lay(s.b2, true); B.by_entity = B.by_entity || {}; const o = (B.by_entity[s.ent] = B.by_entity[s.ent] || {}); if (v) o[k] = v; else delete o[k]; this.tidy(this.blk(s.b2)); }
  /** HA-Editor für eine erzeugte Karte: gespeichert wird nur der Unterschied, in der gewählten Stufe */
  _ha(box, k) {
    const x = this.cell(k); let before = clone(x.card);
    this.d._haMount(box, clone(x.card), (conf) => {
      if (x.extra) { const p = clone(conf); Object.keys(before).forEach((q) => { if (!(q in p)) p[q] = null; }); before = clone(conf); this.exSet(x.extra.card, p); this.d.changed("ha", false); return; }
      const diff = {}; for (const q of new Set([...Object.keys(before), ...Object.keys(conf)])) if (!["entity", "type", "visibility"].includes(q) && JSON.stringify(before[q]) !== JSON.stringify(conf[q])) diff[q] = conf[q] === undefined ? null : clone(conf[q]);
      before = clone(conf); const solo = {}; for (const q of ["name", "icon"]) if (q in diff) { if (!this.all) solo[q] = diff[q]; delete diff[q]; }
      if (Object.keys(solo).length) this.set(solo, "only"); if (Object.keys(diff).length) this.set(diff); if (Object.keys(solo).length || Object.keys(diff).length) this.d.changed("ha", false);
    });
  }

  // ---- Bedienung
  select(k) { const x = this.cell(k); if (!x) return; if (this.all) this.scope = "house"; else if (!this.d.sel || this.d.sel.k !== k) this.scope = "only"; this.d.sel = { k }; this.d.sub = null; this.d.q = ""; this.mark(); this.d._panel(); this.d._show(); }
  raw(x) { return clone(x.extra ? x.extra.card : { ...x.card, ...(x.only ? { hc_only: x.only } : {}) }); }
  addExtra(b, card, after) { const id = this.xid(), l = this.seq(b), x = { id, card }; if (after) x.after = after; else if (l.length && l[l.length - 1].id !== null) x.after = l[l.length - 1].id; this.extras(b, true).push(x); this.d.sub = null; this.d.sel = { k: `${b}|${id}` }; this.scope = "only"; this.d.changed(); return id; }
  move(k, b, before) { // before: Kennung oder null = ans Ende
    const x = this.cell(k), from = x.b; if (this.d.dev !== "all" && from !== b) { this.d.toast("In einen anderen Baustein ziehst du nur mit „Gestalten für: Alle“."); return false; } let xs = this.extras(b).slice(); if (x.extra && from !== b) { const l = this.extras(from, true); l.splice(l.indexOf(x.extra), 1); this.tidy(this.blk(from)); xs = [...xs, x.extra]; }
    if (!x.extra && from !== b) {
      const T = this.blk(b), F = this.blk(from); if (T === F && this.isPage) { this.d.toast("Das Gerät gehört in Home Assistant zu einem anderen Raum."); return false; }
      if (!this.rule || T.shared || F.shared || T.card === "home-rhythm") { this.d.toast("Dorthin geht es nicht. Mit „Kopieren nach …“ oder „Duplizieren“ legst du eine feste Kopie an."); return false; }
      if (F.include) F.include = F.include.filter((i) => i !== x.id); if (F.order) F.order = F.order.filter((i) => i !== x.id); if (T.exclude) T.exclude = asList(T.exclude).filter((i) => i !== x.id);
      // Passt das Gerät schon nach den Regeln hierher, braucht es keinen Eintrag
      const all = collectEntities(this.ed._hass), ta = this.at(b);
      const natural = (this.isPage ? assignBlocks(all.filter((e) => !excludedWhy(e, this.cfg)), ta.list, this.ed._ctx).result[ta.i]
        : planRoom(this.cfg, (this.ed._hass.areas || {})[this.pg.area.area_id], this.ed._ctx, all, this.plan.hr).result[(ta.pre === "left" ? 0 : this.plan.left.length) + ta.i]).hits.some((e) => e.entity_id === x.id);
      if (!natural) T.include = [...asList(T.include), x.id];
      const own = (F.by_entity || {})[x.id]; if (own) { T.by_entity = { ...(T.by_entity || {}), [x.id]: own }; delete F.by_entity[x.id]; } this.tidy(F);
      if (!["tile", "template", "thermostat", "graph"].includes(T.card || "tile")) before = null;
    }
    const ids = this.seq(b).map((c) => c.id).filter((i) => i !== x.id), at = before == null ? -1 : ids.indexOf(before); ids.splice(at < 0 ? ids.length : at, 0, x.id); this.writeSeq(b, ids, xs); this.d.sel = { k: `${b}|${x.id}` }; return true;
  }
  click(t, d) {
    const D = this.d, s = D.sel || {}, x = s.k ? this.cell(s.k) : null, grid = (o) => { this.set({ grid_options: o }); D.changed(); }, done = () => D.changed();
    switch (d.d) {
      case "blk": D.sel = { b: this.base(d.b) }; D.sub = null; this.mark(); D._panel(); return true;
      case "page": D.sel = { page: 1 }; D.sub = null; this.mark(); D._panel(); return true;
      case "ascope": this.scope = d.v; this.mark(); D._panel(); return true;
      case "aspread": { const o = (this.lay(x.b).by_entity || {})[x.id], p = clone(o); delete p.name; delete p.icon; this.set(p); done(); D.toast("Übernommen."); return true; }
      case "areset": if (D.dev !== "all") { if (x.extra) D.putDev(x.extra.card, D.dev, null); else { const L = this.lay(x.b); if (L.by_entity) delete L.by_entity[x.id]; this.tidy(this.blk(x.b)); } done(); return true; }
      { const B = this.blk(x.b), o = (B.by_entity || {})[x.id]; if (o) delete B.by_entity[x.id]; if (B.include) B.include = B.include.filter((i) => i !== x.id); this.tidy(B); done(); return true; }
      case "aalign": this.align(s.b); done(); D.toast("Angeglichen. Eigene Namen, Symbole und feste Karten sind geblieben."); return true;
      case "agotpl": D.X.t = this.blk(s.b).template; D.tool = "templates"; D.sel = null; D.render(); scrollTo(0, 0); return true;
      case "pcol": this.cfg.pages[this.pg.p].max_columns = +d.v; done(); return true;
      case "apmv": { const l = this.cfg.pages, i = this.pg.p, j = i + +d.n; if (j < 0 || j >= l.length) return true; [l[i], l[j]] = [l[j], l[i]]; D.commit(); D.render(); return true; }
      case "apdup": { const l = this.cfg.pages, i = this.pg.p, n = clone(l[i]); n.title = `${n.title} (Kopie)`; n.path = D.newPath(`${this.pg.path}-kopie`); l.splice(i + 1, 0, n); D.commit(); D._go(n.path); D.sel = { page: 1 }; D.toast("Seite dupliziert, mit eigenem Pfad."); return true; }
      case "apdel": { const near = D.autos("page").filter((x) => x.p !== this.pg.p); this.cfg.pages.splice(this.pg.p, 1); D.commit(); D._go((near[0] || D.pages[0] && D.pages[0].view || D.autos()[0]).path); D.toast("Seite entfernt. Mit dem Pfeil oben machst du das rückgängig."); return true; }
      case "amc": this.cfg.max_columns = +d.v; done(); return true;
      case "aopen": this.cfg.floor_openings = this.cfg.floor_openings === false; done(); return true;
      case "ashow": { const B = this.blk(d.b, true); [B, this.lay(d.b), this.seen(d.b)].forEach((M) => { if (M && M.hide) M.hide = asList(M.hide).filter((i) => i !== d.v); }); this.tidy(B); done(); return true; }
      case "ahide": { const b = x ? x.b : s.b2, id = x ? x.id : s.ent, B = this.lay(b, true); B.hide = [...asList(B.hide), id]; D.sel = null; done(); D.toast("Ausgeblendet. Unter der Überschrift des Bausteins oder in „Seite einstellen“ holst du es zurück."); return true; }
      case "abhead": { const B = this.blk(s.b, true); if (B.heading === false) delete B.heading; else B.heading = false; done(); return true; }
      case "ablk": { const l = d.side === "p" ? this.pageBlocks : this.cfg.room[d.side]; l.push({ name: "Neuer Baustein", card: "tile", any: [d.side === "p" ? { domain: "sensor", device_class: "battery" } : { domain: "media_player" }] }); D.sel = { b: d.side + (l.length - 1) }; done(); return true; }
      case "abmv": case "abside": case "abdup": case "abdel": {
        const { list: l, i, pre: side } = this.at(s.b), B = l[i];
        if (d.d === "abmv") { const j = i + +d.n; if (j < 0 || j >= l.length) return true; [l[i], l[j]] = [l[j], l[i]]; D.sel = { b: side + j }; }
        if (d.d === "abside") { const to = side === "left" ? "right" : "left"; l.splice(i, 1); this.cfg.room[to].push(B); D.sel = { b: to + (this.cfg.room[to].length - 1) }; }
        if (d.d === "abdup") { const n = clone(B); delete n.extra; delete n.include; n.shared = true; n.name = `${B.name || "Baustein"} (Kopie)`; if (B.include) n.any = [...asList(n.any), { entity_id: B.include }]; l.splice(i + 1, 0, n); D.sel = { b: side + (i + 1) }; }
        if (d.d === "abdel") { l.splice(i, 1); D.sel = null; }
        done(); if (d.d === "abdup") D.toast("Baustein dupliziert. Er zeigt dieselben Geräte noch einmal" + (this.room ? ", in allen Räumen." : ".")); if (d.d === "abdel") D.toast("Baustein " + (this.room ? "in allen Räumen " : "") + "entfernt. Mit dem Pfeil oben machst du das rückgängig."); return true;
      }
      case "atiles": { const B = this.blk(x.b); B.card = "tile"; D.sel = { b: x.b }; done(); D.toast("Umgewandelt. Jetzt lässt sich jede Kachel einzeln gestalten."); return true; }
      case "arow": D.sel = { ent: d.v, b2: d.b }; this.mark(); D._panel(); return true;
      case "back": if (s.ent) { D.sel = { b: s.b2 }; this.mark(); D._panel(); return true; } return false;
      case "armv": { const e = this.seq(s.b2).find((c) => c.hits), l = e.hits.map((q) => q.entity_id), i = l.indexOf(s.ent), j = i + +d.n; if (j < 0 || j >= l.length) return true; [l[i], l[j]] = [l[j], l[i]]; this.writeSeq(s.b2, l, []); done(); return true; }
      case "w": grid({ columns: +d.v }); return true;
      case "h": grid({ rows: d.v === "auto" ? "auto" : +d.v }); return true;
      case "sizeauto": if (x.extra) { this.exSet(x.extra.card, { grid_options: null }); done(); } return true;
      case "only": { const o = D.nextOnly(x.only, d.k, d.v); if (o === undefined) return true; this.set({ hc_only: o }, this.scope, true); done(); return true; }
      case "color": this.set({ color: d.v || null }); done(); return true;
      case "flag": { const c = x.card, k = d.k; if (k === "features") { const f = FEATURES[String(c.entity).split(".")[0]][1], on = asList(c.features).length; this.set({ features: on ? null : clone(f), grid_options: { rows: null } }); }
        else if (k === "!hide_state") this.set({ hide_state: c.hide_state ? null : true }); else this.set({ [k]: c[k] ? null : true }); done(); return true; }
      case "mv": { const l = this.seq(x.b), i = l.indexOf(x), j = i + +d.n; if (j < 0 || j >= l.length) return true; if (this.move(x.k, x.b, +d.n < 0 ? l[j].id : (l[j + 1] || {}).id ?? null)) done(); return true; }
      case "dup": this.addExtra(x.b, this.raw(x), x.id); D.toast(x.extra ? "Dupliziert. Die Kopie steht direkt daneben." : "Dupliziert. Die Kopie ist fest, steht nur hier und folgt nicht mehr der Regel."); return true;
      case "del": { const l = this.extras(x.b, true), i = l.indexOf(x.extra); l.splice(i, 1); l.forEach((e) => { if (e.after === x.id) { if (x.extra.after) e.after = x.extra.after; else delete e.after; } }); this.tidy(this.blk(x.b)); D.sel = null; done(); D.toast("Entfernt. Mit dem Pfeil oben machst du das rückgängig."); return true; }
      case "pickent": if (D.sub !== "ent") return false; x.extra.card.entity = d.v; D.sub = null; D.q = ""; done(); return true;
    }
    return false;
  }
  input(k, v) {
    const x = this.d.sel.k ? this.cell(this.d.sel.k) : null;
    if (k === "row:name") this._rowSet("name", v); else if (k === "blk:name") { const B = this.blk(this.d.sel.b, true); if (v) B.name = v; else delete B.name; }
    else if (k === "name:name" && x) { if (x.extra) this.exSet(x.extra.card, { name: v || null }); else if (v) this.set({ name: v }, "only"); else this._clean(x, "name"); }
  }
  down(e) {
    const bg = e.target.closest("[data-bg]"); if (bg) {
      const sec = bg.closest(".dblk"), from = this.at(sec.dataset.b); e.preventDefault();
      this.d._drag(e, sec, this.name(sec.dataset.b), ".dblk", (box, over, after) => { const side = box.dataset.l.slice(4); return { side, i: over ? this.at(over.dataset.b).i + (after ? 1 : 0) : this.cfg.room[side].length }; }, (to) => {
        const B = from.list[from.i], T = this.cfg.room[to.side], same = T === from.list; if (same && (to.i === from.i || to.i === from.i + 1)) return; from.list.splice(from.i, 1); const i = same && to.i > from.i ? to.i - 1 : to.i; T.splice(i, 0, B); this.d.sel = { b: to.side + i }; this.d.sub = null; this.d.changed(); }); return;
    }
    const el = e.target.closest(".cell[data-k]"), rs = e.target.closest("[data-rs]"), grip = e.target.closest("[data-grip]"); if (!el || (!rs && !grip && (e.pointerType !== "mouse" || !e.target.classList.contains("shd")))) return;
    const x = this.cell(el.dataset.k); if (!x || x.lock || (!x.id && !x.extra) || (this.all && !rs)) return;
    if (rs) { this.d._resize(e, el, this.d.opts(x.card, el.querySelector(":scope>hui-card")), (p) => { this.set({ grid_options: p }); this.d.changed(); }); return; }
    this.d._drag(e, el, this.label(x), ".cell[data-k]", (box, over, after) => {
      const b = box.dataset.l; if (!over) return { b, before: null }; const o = this.cell(over.dataset.k); if (!o || o.b !== b) return null;
      const l = this.seq(b); return { b, before: after ? (l[l.indexOf(o) + 1] || {}).id ?? null : o.id };
    }, (to) => { if (to.before === x.id) return; if (this.move(x.k, to.b, to.before)) { this.scope = "only"; this.d.changed(); } });
  }
}

// ---------------------------------------------------------------------------
// Regel als Satz (seit 0.7.0): „Zeige alle Lichter mit Label Stimmung“ – Wörter antippen statt Textfelder
// ---------------------------------------------------------------------------

const DOMAIN_MANY = { light: "Lichter", switch: "Schalter", cover: "Rollläden", climate: "Thermostate", sensor: "Messwerte", binary_sensor: "Melder", media_player: "Medienspieler", fan: "Lüfter", camera: "Kameras", lock: "Schlösser", button: "Tasten", number: "Zahlenwerte", select: "Auswahllisten", valve: "Ventile", vacuum: "Saugroboter", input_boolean: "Helfer (an/aus)", input_number: "Helfer (Zahl)", input_select: "Helfer (Auswahl)", scene: "Szenen", script: "Skripte", automation: "Automationen", humidifier: "Luftbefeuchter", water_heater: "Warmwasserbereiter", siren: "Sirenen", calendar: "Kalender", weather: "Wetter", person: "Personen", update: "Updates", timer: "Timer", event: "Ereignisse", alarm_control_panel: "Alarmanlagen" };
const CLASS_NAMES = { window: "Fenster", door: "Tür", garage_door: "Garagentor", opening: "Öffnung", temperature: "Temperatur", humidity: "Luftfeuchte", battery: "Batterie", power: "Leistung", energy: "Energie", motion: "Bewegung", occupancy: "Anwesenheit", smoke: "Rauch", moisture: "Nässe", illuminance: "Helligkeit", carbon_dioxide: "CO₂", pressure: "Druck", atmospheric_pressure: "Luftdruck", shutter: "Rollladen", blind: "Jalousie", curtain: "Vorhang", awning: "Markise", garage: "Garage", outlet: "Steckdose", connectivity: "Verbindung", problem: "Problem", gas: "Gas", water: "Wasser", wind_speed: "Windgeschwindigkeit", signal_strength: "Signalstärke", voltage: "Spannung", current: "Strom", plug: "Stecker", running: "Läuft", tamper: "Sabotage", timestamp: "Zeitpunkt" };
const RULE_FIELDS = [["domain", "Art", ""], ["device_class", "Klasse", "der Klasse"], ["label", "Label", "mit Label"], ["area", "Raum", "im Raum"], ["floor", "Etage", "auf der Etage"], ["name_contains", "Stichwort", "mit dem Wort"], ["integration", "Integration", "aus"]];

class HomeCockpitRule {
  constructor(d) { this.d = d; this.old = false; }
  /** Baustein, dessen Regel gerade offen ist – im Raum, auf einer Regelseite oder mitten in einer festen Seite */
  get block() { const d = this.d, s = d.sel; if (!s) return null; if (d.auto) return s.b ? d.A.blk(s.b) : null; const c = s.p && d.get(s.p); return c && c.type === BLOCK_CARD ? c.block : null; }
  get inRoom() { return !!(this.d.auto && this.d.A.room); }
  get ents() { const cfg = this.d.cfg, h = this.d.ed._hass, rooms = this.inRoom ? new Set(buildLayout(cfg, h).floors.flatMap((f) => f.areas.map((a) => a.area_id))) : null; return collectEntities(h).filter((e) => !excludedWhy(e, cfg) && (!rooms || rooms.has(e.area_id))); }
  _id(f, v) { const h = this.d.ed._hass; return f === "label" ? lower(this.d.ed._ctx.labels[lower(v)] || v) : f === "area" ? resolveId(h.areas || {}, v, "area_id") || v : f === "floor" ? resolveId(h.floors || {}, v, "floor_id") || v : v; }
  word(f, v) {
    const h = this.d.ed._hass, id = this._id(f, v); if (f === "domain") return DOMAIN_MANY[v] || v; if (f === "device_class") return CLASS_NAMES[v] || ["sensor", "binary_sensor", "cover", "number", "switch"].map((x) => h.localize && h.localize(`component.${x}.entity_component.${v}.name`)).find(Boolean) || v;
    if (f === "label") return (asList(this.d.L.reg).find((l) => lower(l.label_id) === id) || {}).name || v; if (f === "area") return ((h.areas || {})[id] || {}).name || v; if (f === "floor") return ((h.floors || {})[id] || {}).name || v; return f === "name_contains" ? `„${v}“` : v;
  }
  html() {
    const b = this.block; if (!b) return ""; if (!this.d.L.reg && !this._ask) { this._ask = true; this.d.L.open().then(() => { if (this.d.active && !this.d.tool && !this.d.sub && this.block) this.d._panel(); }); }
    const chip = (k, g, f, txt) => `<button class="rc${k === "not" ? " no" : ""}" data-d="rl" data-k="${k}" data-g="${g}" data-f="${f}">${esc(txt)}</button>`;
    const line = (g, i, k) => { const words = (f) => asList(g[f]).map((v) => this.word(f, v)).join(" oder ");
      return chip(k, i, "domain", g.domain ? words("domain") : "Geräte") + RULE_FIELDS.slice(1).filter(([f]) => asList(g[f]).length).map(([f, , t]) => ` ${t} ${chip(k, i, f, words(f))}`).join("") + (g.entity_id ? ` <span class="nt">und nur ${asList(g.entity_id).length} bestimmte</span>` : "") + ` <button class="rc ad" data-d="rl" data-k="${k}" data-g="${i}" data-f="+">+ Merkmal</button>`; };
    const any = asList(b.any), not = asList(b.not);
    return `<div class="rsen"><span class="l">Regel</span><div class="rs1">Zeige alle ${any.length ? any.map((g, i) => (i ? `<div class="ro1">oder alle</div>` : "") + line(g, i, "any")).join("") : line({}, 0, "any")}${this.inRoom ? ` <span class="nt" style="white-space:nowrap;line-height:1.4">in jedem Raum</span>` : ""}${not.map((g, i) => `<div class="ro1">aber nicht</div>${line(g, i, "not")}`).join("")}</div>
      <div class="rw">${this.d._b("rl", "plus", "Oder …", `data-k="any" data-g="${any.length}" data-f="domain" ${any.length ? "" : "disabled"}`)}${this.d._b("rl", "plus", "Aber nicht …", `data-k="not" data-g="${not.length}" data-f="+"`)}</div>
      <button class="lnk" data-d="rlold">${this.old ? "Textfelder ausblenden" : "Regel als Textfelder zeigen"}</button></div>`;
  }
  _at() { const [, k, g, f] = this.d.sub.split("|"); return { k, i: +g, f, g: asList((this.block || {})[k])[+g] || {} }; }
  pick() {
    const d = this.d, b = this.block, { k, i, f, g } = this._at(); if (!b) return ""; const n = this.ents.filter((e) => matchBlock(e, b, d.ed._ctx)).length, isNew = i >= asList(b[k]).length;
    const sub = `${n} ${n === 1 ? "Gerät passt" : "Geräte passen"} zur ganzen Regel`, del = !isNew && (k === "not" || asList(b[k]).length > 1) ? d._b("rldel", "delete-outline", k === "not" ? "Diesen Ausschluss entfernen" : "Diesen Teil entfernen") : "";
    if (f === "+") return d._head(k === "not" ? "Was soll nicht erscheinen?" : "Welches Merkmal?", sub, 1) + `<div class="pk">${RULE_FIELDS.filter(([x]) => !asList(g[x]).length && !(this.inRoom && ["area", "floor"].includes(x) && k === "any")).map(([x, l]) => `<button data-d="rl" data-k="${k}" data-g="${i}" data-f="${x}"><span>${l}<small>${{ domain: "Licht, Schalter, Rollladen …", device_class: "Fenster, Temperatur, Batterie …", label: "Deine Labels aus Home Assistant", area: "Nur bestimmte Räume", floor: "Nur bestimmte Etagen", name_contains: "Wort im Namen oder in der ID", integration: "Shelly, HomeRhythm …" }[x]}</small></span></button>`).join("")}</div>${del}`;
    const T = RULE_FIELDS.find((x) => x[0] === f);
    if (f === "name_contains") return d._head("Welches Wort im Namen?", sub, 1) + `<div><label class="l" for="d-rlt">Wort</label><input id="d-rlt" value="${esc(listText(g[f]))}" placeholder="z. B. decke" autocomplete="off"></div><div class="nt">Mehrere Wörter mit Komma trennen. Eines davon muss vorkommen.</div>${d._b("rlok", "check", "Fertig")}${del}`;
    return d._head({ domain: "Welche Art Geräte?", device_class: "Welche Klasse?", label: "Welches Label?", area: "Welcher Raum?", floor: "Welche Etage?", integration: "Welche Integration?" }[f], sub, 1) + `<div><label class="l" for="d-q">Suchen</label><input id="d-q" value="${esc(d.q)}" placeholder="Teilwörter" autocomplete="off"></div><div class="pk" data-list="rule">${this.list()}</div>${d._b("rlok", "check", "Fertig")}${del}<div class="nt">Mehrere ${T[1] === "Art" ? "Arten" : "Einträge"} antippen heißt: einer davon genügt. Die Zahl zeigt, wie viele Geräte passen.</div>`;
  }
  list() {
    const { f, g } = this._at(), h = this.d.ed._hass, ents = this.ents, ctx = this.d.ed._ctx, cur = asList(g[f]).map((v) => String(this._id(f, v))), rest = { ...g }; delete rest[f]; const base = ents.filter((e) => matchGroup(e, rest, ctx));
    const get = { domain: (e) => [e.domain], device_class: (e) => (e.device_class ? [e.device_class] : []), label: (e) => e.labels.map(lower), area: (e) => (e.area_id ? [e.area_id] : []), floor: (e) => (e.floor_id ? [e.floor_id] : []), integration: (e) => (e.platform ? [e.platform] : []) }[f], cnt = new Map(); base.forEach((e) => get(e).forEach((v) => cnt.set(v, (cnt.get(v) || 0) + 1)));
    const extra = f === "label" ? asList(this.d.L.reg).map((l) => lower(l.label_id)) : f === "area" ? Object.keys(h.areas || {}) : f === "floor" ? Object.keys(h.floors || {}) : [], all = [...new Set([...cur, ...cnt.keys(), ...extra])].map((v) => ({ v, n: cnt.get(v) || 0, t: this.word(f, v), on: cur.includes(v) })).filter((x) => this.d._match(`${x.t} ${x.v}`)).sort((a, b) => b.on - a.on || (b.n > 0) - (a.n > 0) || a.t.localeCompare(b.t, "de"));
    return `<button data-d="rlv" data-v="" aria-pressed="${!cur.length}"><span>${f === "domain" ? "alle Arten" : "egal"}</span><em>${base.length}</em></button>` + all.slice(0, 80).map((x) => `<button data-d="rlv" data-v="${esc(x.v)}" aria-pressed="${x.on}"><span>${esc(x.t)}</span><em>${x.n}</em></button>`).join("") + (all.length ? "" : `<div class="nt">Nichts gefunden.</div>`);
  }
  _write(v) {
    const b = this.block, { k, i, f } = this._at(), l = (b[k] = asList(b[k])); if (i >= l.length) { if (!v.length) return; l.push({}); } const g = l[i];
    // Namen statt IDs speichern, wie überall im Bauplan
    const nm = v.map((x) => (["label", "area", "floor"].includes(f) ? this.word(f, x) : x)); if (nm.length) g[f] = nm.length === 1 ? nm[0] : nm; else delete g[f];
    if (!Object.keys(g).length && (k === "not" || l.length > 1)) { l.splice(i, 1); this.d.sub = null; } if (k === "any" && l.length === 1 && !Object.keys(l[0]).length) b.any = []; if (!asList(b.not).length) delete b.not;
  }
  click(d) {
    const D = this.d, b = this.block; D._w = null; if (!b) return;
    if (d.d === "rl") { D.sub = `rl|${d.k}|${d.g}|${d.f}`; D.q = ""; D._panel(); return; }
    if (d.d === "rlold") { this.old = !this.old; D._panel(); return; }
    if (d.d === "rlok") { D.sub = null; D.q = ""; D._panel(); return; }
    if (d.d === "rldel") { const { k, i } = this._at(); b[k].splice(i, 1); if (!b[k].length) delete b[k]; D.sub = null; D.changed(); return; }
    if (d.d === "rlv") { const { f, g } = this._at(), cur = asList(g[f]).map((v) => String(this._id(f, v))); this._write(!d.v ? [] : cur.includes(d.v) ? cur.filter((x) => x !== d.v) : [...cur, d.v]); D.changed(); }
  }
  text(v) { this._write(v.split(",").map((x) => x.trim()).filter(Boolean)); this.d.changed("rltext", false); }
}

// ---------------------------------------------------------------------------
// Zahnrad: Kartenvorlagen gestalten, Etagen und Räume ordnen (seit 0.7.0)
// ---------------------------------------------------------------------------

const TOOL_CSS = `
.dstrip.all{background:color-mix(in srgb,#8e24aa 16%,var(--hc-card))} #dz .dtabs .alltab{color:#8e24aa!important;font-weight:600} #dz.dkm .dtabs .alltab{color:#ce93d8!important}
.dstage.all .cell>hui-card{opacity:.82} .dstage.all .cell>.shd{outline:1px dashed color-mix(in srgb,#8e24aa 60%,transparent);outline-offset:1px} .bgrip{width:40px;height:36px;display:grid;place-items:center;touch-action:none;cursor:grab;color:var(--hc-sub)} #dz .dsh .bgrip{flex:none;margin:-4px -6px -4px 0}
.rs1{font-size:16px;line-height:2.75} #dz .rc{border:0;border-radius:19px;background:#0277bd;color:#fff;min-height:38px;padding:3px 13px;font-weight:600;font-size:15px;line-height:1.25} #dz .rc.no{background:#c62828} #dz .rc.ad{background:none;border:2px dashed var(--hc-line);color:var(--hc-sub);font-weight:400} .ro1{font-weight:600;color:var(--hc-sub)} .rsen{display:grid;gap:6px} #dz .lnk{border:0;background:none;color:var(--hc-acc);text-align:left;min-height:40px;padding:0;font-size:14px;text-decoration:underline}
.dp .ruleold{display:none} .dp .showold .ruleold{display:block} #dz .pk button[aria-pressed=true]{background:#0288d1;border-color:#0288d1;color:#fff;font-weight:600} #dz .pk em{font-style:normal;margin-left:auto;opacity:.85}
.tgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,270px),1fr));gap:16px;max-width:1100px;margin:0 auto} #dz .tcard{border:1px solid var(--hc-line);background:var(--hc-card);border-radius:14px;padding:14px;text-align:left;display:flex;flex-direction:column;gap:10px;min-width:0} .tcard b{font-size:16px;overflow-wrap:anywhere} .tcard small{color:var(--hc-sub);font-size:13px} #dz .tcard{position:relative} .tcard::after{content:"";position:absolute;inset:0;z-index:5;border-radius:14px} .tprev{pointer-events:none;overflow:hidden;max-height:220px;border-radius:12px} #dz .tcard.add{border:2px dashed var(--hc-line);align-items:center;justify-content:center;min-height:110px;color:var(--hc-sub)}
.tex{max-width:640px;margin:0 auto} .tex .cell>.shd{cursor:default} .exn{display:flex;align-items:center;gap:8px;margin:14px 0 6px;font-size:14px;color:var(--hc-sub)} .exn span{flex:1;min-width:0;overflow-wrap:anywhere}
.fbox{max-width:760px;margin:0 auto 14px;border:1px solid var(--hc-line);background:var(--hc-card);border-radius:14px;overflow:hidden} .fr{display:flex;align-items:center;gap:6px;min-height:54px;padding:2px 12px 2px 4px;border-top:1px solid var(--hc-line)} .fbox>.fr:first-child{border-top:0;background:var(--hc-soft);font-weight:500} .fr.sub{padding-left:20px} .fr.out .fn{opacity:.5} .fr.sel{box-shadow:inset 0 0 0 3px var(--primary-color)}
#dz .fn{flex:1;min-width:0;border:0;background:none;text-align:left;min-height:48px;display:flex;align-items:center;gap:12px;padding:0;font-size:16px;font-weight:inherit} .fn small{display:block;color:var(--hc-sub);font-size:13px;font-weight:400} #dz .fr .tg{width:auto;flex:none} .fg{width:40px;height:44px;display:grid;place-items:center;touch-action:none;cursor:grab;color:var(--hc-sub);flex:none} .fr.drag{opacity:.35} .fr.over{box-shadow:0 -3px 0 var(--primary-color)} .fr.under{box-shadow:0 3px 0 var(--primary-color)} .fbox.opt{padding:8px 16px} .fbox.opt .tg{padding:6px 0;line-height:1.35} .fbox .tg i{background:#8b989f} .fbox .tg[aria-checked=true] i{background:var(--primary-color)} .fbox details>summary{min-height:48px;display:flex;align-items:center;cursor:pointer;font-weight:500}
.fbox #main{border:0;padding:0 0 14px;background:none;display:flex;flex-direction:column;gap:12px;min-width:0} .fbox #prev{display:none}
`;
const FEATURE_DOMAIN = [[/^light-/, "light"], [/^cover-/, "cover"], [/^(climate|target-temperature)/, "climate"], [/^media-player/, "media_player"], [/^fan/, "fan"], [/^toggle$/, "switch"], [/^trend/, "sensor"]];

class HomeCockpitTools {
  constructor(d) { this.d = d; this.t = null; this.f = null; this.ex = {}; this.old = false; }
  get cfg() { return this.d.cfg; }
  get hass() { return this.d.ed._hass; }
  reset() { this.t = null; this.f = null; this.swap = null; this.old = false; }
  back() { if (this.swap !== null && this.swap !== undefined) { this.swap = null; return true; } if (this.d.tool === "templates" && this.t) { this.t = null; return true; } return false; }
  strip() {
    if (this.d.tool === "templates") { const t = this.t && this.cfg.templates[this.t]; if (!t) return "<b>Kartenvorlagen.</b> So sieht eine Art Gerät überall aus. Antippen zum Gestalten."; const u = this.uses(this.t); return `<b>Vorlage „${esc(t.label)}“.</b> ${u.length ? `Änderungen wirken überall: ${esc(this.useText(u))}.` : "Noch nicht verwendet."}`; }
    return "<b>Etagen und Räume.</b> Am Griff ziehen zum Ordnen. Schalter aus heißt: nicht im Dashboard. In Home Assistant wird nichts geändert.";
  }
  view(st) {
    const d = this.d; d._old = d.pool; d.pool = new Map(); d.live = new Set();
    if (d.tool === "templates") return this.t && this.cfg.templates[this.t] ? this._tpl(st) : this._tpls(st);
    this._floors(st);
  }
  _show(st, html, panel) { const d = this.d, old = d._$(".dp"), y = old && this._pk === (this.f || this.t) ? old.scrollTop : 0; this._pk = this.f || this.t; if (html !== null) st.innerHTML = html; d._$(".dbody").classList.toggle("has", !!panel); d._$(".dps").innerHTML = panel ? `<aside class="dp" aria-label="Einstellungen">${panel}</aside>` : ""; const p = d._$(".dp"); if (p) p.scrollTop = y; return p; }

  // ---- Kartenvorlagen
  uses(id) {
    const out = [], c = this.cfg, add = (b, where) => { if (b && b.card === "template" && b.template === id) out.push({ b, where }); };
    ["left", "right"].forEach((s) => asList((c.room || {})[s]).forEach((b) => add(b, "alle Räume"))); asList(c.pages).forEach((p) => asList(p.blocks).forEach((b) => add(b, `Seite „${p.title}“`)));
    const walk = (n, w) => { if (Array.isArray(n)) n.forEach((x) => walk(x, w)); else if (n && typeof n === "object") { if (n.type === BLOCK_CARD) add(n.block, w); Object.values(n).forEach((x) => walk(x, w)); } }; [...asList(c.views_before), ...asList(c.views_after)].forEach((v) => walk(v, `Seite „${v.title || v.path}“`)); return out;
  }
  useText(u) { return u.map((x) => `Baustein „${x.b.name || "ohne Name"}“ (${x.where})`).join(", "); }
  domainOf(t) { if (t.domain) return t.domain; const j = asList(t.card && t.card.features).map((f) => String(f.type)); for (const x of j) { const m = FEATURE_DOMAIN.find(([r]) => r.test(x)); if (m) return m[1]; } return { thermostat: "climate", light: "light", sensor: "sensor", gauge: "sensor", "media-control": "media_player" }[(t.card || {}).type] || "light"; }
  /** Drei echte Geräte zum Ansehen: aus den Bausteinen, die die Vorlage benutzen, sonst passende Art */
  examples(id) {
    const t = this.cfg.templates[id], all = collectEntities(this.hass).filter((e) => !excludedWhy(e, this.cfg)), ctx = this.d.ed._ctx, hit = this.uses(id).flatMap(({ b }) => all.filter((e) => matchBlock(e, b, ctx))), dom = this.domainOf(t), seen = new Set();
    const auto = [...hit, ...(hit.length ? [] : all.filter((e) => e.domain === dom))].filter((e) => !seen.has(e.entity_id) && seen.add(e.entity_id)).slice(0, 3); const own = this.ex[id] || {}; Object.keys(own).forEach((i) => { const e = all.find((x) => x.entity_id === own[i]); if (e) auto[i] = e; }); return auto.filter(Boolean);
  }
  async fill(id, ents) { const a = (this.hass.areas || {})[(ents[0] || {}).area_id] || null; return (await baseCards({ card: "template", template: id }, ents, a, { ...this.cfg, _dev: this.d.asDev })).map((c) => devCard(c, this.d.asDev)); }
  async _tpls(st) {
    const d = this.d, stamp = d._stamp, ids = Object.keys(this.cfg.templates), cards = await Promise.all(ids.map((id) => { const ex = this.examples(id); return ex.length ? this.fill(id, this.cfg.templates[id].per === "all" ? ex : ex.slice(0, 1)) : []; })); if (stamp !== d._stamp) return;
    this._show(st, `<div class="dtool" style="border:0;background:none;padding:0 0 12px;max-width:1100px"><header><button data-d="tback" aria-label="Zurück"><ha-icon icon="mdi:arrow-left"></ha-icon></button><div><b>Kartenvorlagen</b><small>${ids.length} ${ids.length === 1 ? "Vorlage" : "Vorlagen"}</small></div></header></div><div class="tgrid">${ids.map((id) => { const u = this.uses(id); return `<button class="tcard" data-d="xt" data-v="${esc(id)}"><b>${esc(this.cfg.templates[id].label)}</b><div class="tprev" data-id="${esc(id)}"></div><small>${u.length ? esc(this.useText(u)) : "Noch nicht verwendet"}</small></button>`; }).join("")}<button class="tcard add" data-d="xtnew"><ha-icon icon="mdi:plus"></ha-icon>Neue Vorlage</button></div>${ids.length ? "" : `<div class="nt" style="max-width:1100px;margin:16px auto;color:var(--hc-sub)">Noch keine Vorlagen. Du kannst auch auf einer eigenen Seite eine fertige Karte antippen und „Automatisch machen“ wählen.</div>`}`);
    st.querySelectorAll(".tprev").forEach((x, i) => { const c = cards[i][0]; if (c && !isPopupCard(c)) x.appendChild(d._el(c)); else x.innerHTML = `<div class="ph">${c ? "Pop-up" : "Kein passendes Gerät"}</div>`; });
  }
  async _tpl(st) {
    const d = this.d, id = this.t, t = this.cfg.templates[id], ex = this.examples(id), stamp = d._stamp, all = t.per === "all", cards = all ? [(await this.fill(id, ex))[0]] : await Promise.all(ex.map(async (e) => (await this.fill(id, [e]))[0])); if (stamp !== d._stamp) return;
    if (this.swap !== null && this.swap !== undefined) { d.sub = "ent"; d.pool = d._old; d.live = new Set([...d.pool.values()].flat()); this._show(st, null, d._head("Gerät tauschen", "Nur für diese Vorschau", 1) + `<div><label class="l" for="d-q">Name, Raum oder ID suchen</label><input id="d-q" value="${esc(d.q)}" autocomplete="off"></div><div class="pk" data-list="ent">${d._entList()}</div>`); return; }
    const c = t.card, st0 = String(c.type), dom = (ex[0] || {}).domain || this.domainOf(t), fe = FEATURES[dom], u = this.uses(id);
    const html = `<div class="tex"><div class="dtool" style="border:0;background:none;padding:0"><header><button data-d="tback" aria-label="Zurück"><ha-icon icon="mdi:arrow-left"></ha-icon></button><div><b>${esc(t.label)}</b><small>${all ? "eine Karte für alle Geräte" : "eine Karte je Gerät"}</small></div></header></div>${(all ? [0] : ex).map((e, i) => `<div class="exn"><span>${esc(all ? ex.map((x) => x.name).join(", ") : e.name)}</span><button class="db" data-d="xswap" data-v="${i}"><ha-icon icon="mdi:swap-horizontal"></ha-icon>Gerät tauschen</button></div><div class="dgrid" data-ex="${i}"></div>`).join("") || `<div class="ph">Kein passendes Gerät gefunden.</div>`}</div>`;
    const el0 = [...d._old.values()].flat()[0], p = this._show(st, html, d._head(t.label, "Kartenvorlage, gilt überall") + `<div><label class="l" for="d-xname">Name der Vorlage</label><input id="d-xname" value="${esc(t.label)}"></div>` + `<div data-size></div>`
      + (st0 === "tile" ? `<div><span class="l">Farbe</span><div class="cw">${TILE_COLORS.map(([v, l]) => `<button data-d="color" data-v="${v}" aria-pressed="${(c.color || "") === v}" aria-label="${l}" title="${l}"><i style="background:${v === "primary" ? "#009ac7" : v ? `var(--${v}-color)` : "conic-gradient(#f5a300 50%,#78868e 0)"}"></i></button>`).join("")}</div></div>` + d._tg("!hide_state", "Zustand anzeigen", !c.hide_state) + d._tg("vertical", "Symbol über dem Text", c.vertical) + (fe ? d._tg("features", fe[0], asList(c.features).length) : "") : "")
      + (["tile", "button", "sensor", "custom:bubble-card"].includes(st0) || "icon" in c ? `<div><span class="l">Symbol (leer: das des Geräts)</span><div data-icon></div></div>` : "")
      + `<div class="rw">${d._b("xdup", "content-duplicate", "Duplizieren")}${d._b("xdel", "delete-outline", "Löschen")}</div>` + (u.length ? `<div class="say">Verwendet in: ${esc(this.useText(u))}</div>` : `<div class="nt">Verwenden: Überschrift eines Bausteins antippen und unter „Karte“ diese Vorlage wählen.</div>`)
      + `<details data-det="ha"><summary>Alle Einstellungen dieser Karte</summary><div class="nt" style="margin-bottom:8px">Gezeigt am Beispiel „${esc((ex[0] || {}).name || "")}“. Gerät und Name werden für jedes Gerät eingesetzt.</div><div data-ha></div></details><details><summary>Als Text bearbeiten</summary><div class="nt" style="margin-bottom:8px">{entity}, {name}, {area} und {entity_name} werden je Gerät ersetzt, {entities} steht für alle Geräte.</div><textarea id="d-json" aria-label="Vorlage als Text" spellcheck="false">${esc(JSON.stringify(c, null, 2))}</textarea><div class="rw" style="margin-top:8px">${d._b("xjson", "check", "Übernehmen")}</div><div class="nt" id="d-jerr">Format: JSON</div></details>`);
    st.querySelectorAll("[data-ex]").forEach((g, i) => { const card = cards[i], e = document.createElement("div"); e.className = "cell" + (i ? "" : " sel"); e.dataset.g = "1"; e._conf = card; if (isPopupCard(card)) e.innerHTML = `<div class="ph">Pop-up, hier nur als Platzhalter</div>`; else e.appendChild(d._el(card)); e.insertAdjacentHTML("beforeend", `<div class="shd"></div>${i ? "" : `<span class="rs" data-rs></span>`}`); g.appendChild(e); });
    const size = () => { d._sizes(); const s = d._$("[data-size]"), cell = st.querySelector("[data-ex] .cell"); if (s && cell) s.innerHTML = `<div style="display:grid;gap:14px">${d._sizeCtl(cells0(), cell.querySelector(":scope>hui-card"), c.grid_options)}</div>`; }, cells0 = () => cards[0] || c; size(); clearTimeout(d._s2); d._s2 = setTimeout(() => { if (d.tool === "templates" && this.t === id && stamp === d._stamp) size(); }, 500);
    const ic = p.querySelector("[data-icon]"); if (ic) d._picker(ic, String(c.icon || "").includes("{") ? "" : c.icon, (v) => { this.set({ icon: v || null }); });
    const de = p.querySelector("[data-det=ha]"); de.addEventListener("toggle", () => { if (de.open && !de._on && cards[0]) { de._on = true; this._ha(de.querySelector("[data-ha]"), id, cards[0], ex[0]); } });
  }
  /** HA-Editor am Beispielgerät: Geändertes wandert mit Platzhaltern zurück in die Vorlage */
  _ha(box, id, card, e) {
    let was = clone(card); const nm = card.name; this.d._haMount(box, clone(card), (conf) => {
      const t = this.cfg.templates[id]; if (!t) return; const walk = (n, k) => (typeof n === "string" ? (k === "name" && nm && n === nm ? "{name}" : n.split(e.entity_id).join("{entity}")) : Array.isArray(n) ? n.map((x) => walk(x, k)) : n && typeof n === "object" ? Object.fromEntries(Object.entries(n).map(([a, b]) => [a, walk(b, a)])) : n);
      for (const q of new Set([...Object.keys(was), ...Object.keys(conf)])) { if (["entity", "entities"].includes(q) || JSON.stringify(was[q]) === JSON.stringify(conf[q])) continue; if (conf[q] === undefined) delete t.card[q]; else t.card[q] = walk(clone(conf[q]), q); }
      was = clone(conf); if (this.d.commit("xha")) this._soft(id);
    });
  }
  /** Nur die Beispiele neu zeichnen, damit der offene HA-Editor stehen bleibt */
  async _soft(id) { const d = this.d, ex = this.examples(id), all = this.cfg.templates[id].per === "all", cards = all ? await this.fill(id, ex) : await Promise.all(ex.map(async (e) => (await this.fill(id, [e]))[0])); d.dz.querySelectorAll("[data-ex] .cell").forEach((c, i) => { const el = c.querySelector(":scope>hui-card"); if (el && cards[i]) { el.config = clone(cards[i]); c._conf = cards[i]; } }); d._sizes(); d._bar(); }
  set(patch) { const t = this.cfg.templates[this.t], n = mergeLook(t.card, patch); t.card = n; this.d.commit(); this.d.render(); }

  // ---- Etagen und Räume
  data() {
    const h = this.hass, c = this.cfg, F = Object.values(h.floors || {}).sort((a, b) => (a.level ?? 0) - (b.level ?? 0)), A = Object.values(h.areas || {}), on = c.floors ? asList(c.floors).map((f) => resolveId(h.floors || {}, f, "floor_id")).filter(Boolean) : F.map((f) => f.floor_id);
    const off = new Set(asList(c.areas_off).map((a) => resolveId(h.areas || {}, a, "area_id"))), order = asList(c.area_order).map((a) => resolveId(h.areas || {}, a, "area_id")), at = (id) => { const i = order.indexOf(id); return i < 0 ? 999 : i; }, sort = (l) => l.sort((a, b) => at(a.area_id) - at(b.area_id) || a.name.localeCompare(b.name, "de")), out = asList((c.outside || {}).areas).map((a) => resolveId(h.areas || {}, a, "area_id"));
    const ic = (x, id) => byArea(c.icons, { area_id: id, name: x.name }) || x.icon, list = [...on.map((id) => h.floors[id]).filter(Boolean), ...F.filter((f) => !on.includes(f.floor_id))].map((f) => ({ id: f.floor_id, name: f.name, icon: ic(f, f.floor_id) || "mdi:home-floor-" + (f.level ?? 0), on: on.includes(f.floor_id), areas: sort(A.filter((a) => a.floor_id === f.floor_id)).map((a) => ({ id: a.area_id, name: a.name, icon: ic(a, a.area_id) || "mdi:door", on: !off.has(a.area_id) })) }));
    const free = sort(A.filter((a) => !a.floor_id || out.includes(a.area_id))); if (free.length) list.push({ id: "_outside", name: (c.outside || {}).name || "Außen", icon: (c.outside || {}).icon || "mdi:tree", on: out.some(Boolean), outside: true, areas: free.map((a) => ({ id: a.area_id, name: a.name, icon: ic(a, a.area_id) || "mdi:door", on: out.includes(a.area_id) && !off.has(a.area_id) })) }); return list;
  }
  _floors(st) {
    const L = this.data(), d = this.d, sw = (k, on, l) => `<button class="tg" role="switch" aria-checked="${!!on}" aria-label="${esc(l)} im Dashboard zeigen" data-d="xon" data-v="${esc(k)}"><i></i></button>`, c = this.cfg, opt = (k, l) => `<button class="tg" role="switch" aria-checked="${c[k] !== false}" data-d="xopt" data-v="${k}">${l}<i></i></button>`, [fi, ai] = (this.f || "").split("|"), F = L.find((x) => x.id === fi), A = F && ai && F.areas.find((x) => x.id === ai), S = A || (F && !ai ? F : null);
    let panel = ""; if (S) { const lay = buildLayout(c, this.hass).floors, pf = lay.find((x) => x.floor_id === F.id), po = A ? pf && pf.areas.find((x) => x.area_id === A.id) : pf; panel = d._head(S.name, A ? `Raum, ${F.name}` : "Etage") + (F.outside && !A ? `<div><label class="l" for="d-xout">Name dieser Gruppe</label><input id="d-xout" value="${esc(F.name)}"></div>` : "") + (po ? `<div><label class="l" for="d-xpath">Adresse der Seite</label><input id="d-xpath" value="${esc(po.path)}"></div>` : `<div class="nt">Nicht im Dashboard. Mit dem Schalter in der Liste holst du ${A ? "den Raum" : "die Etage"} zurück.</div>`) + `<div><span class="l">Symbol</span><div data-icon></div></div>` + (po ? `<button class="db" data-d="topen" data-path="${esc(po.path)}"><ha-icon icon="mdi:palette-outline"></ha-icon>Seite öffnen und gestalten</button>${po.hand ? `<div class="nt">Unter dieser Adresse liegt eine eigene Seite. Sie ersetzt die automatische.</div>` : ""}` : "") + `<div class="nt">${F.outside && !A ? "Hier landen Bereiche, die in Home Assistant keiner Etage zugeordnet sind." : "Name und Zuordnung stammen aus Home Assistant und werden dort geändert."}</div>`; }
    const p = this._show(st, `<div class="dtool" style="border:0;background:none;padding:0 0 12px;max-width:760px"><header><button data-d="tback" aria-label="Zurück"><ha-icon icon="mdi:arrow-left"></ha-icon></button><div><b>Etagen und Räume</b><small>Welche Seiten es gibt und in welcher Reihenfolge</small></div></header></div>
      ${L.map((f) => { const n = f.on ? f.areas.filter((a) => a.on).length : 0; return `<div class="fbox"><div class="fr${f.on ? "" : " out"}${this.f === f.id ? " sel" : ""}" data-fr="${esc(f.id)}">${f.outside || !f.on ? `<span style="width:40px"></span>` : `<span class="fg" data-fg><ha-icon icon="mdi:drag"></ha-icon></span>`}<button class="fn" data-d="xf" data-v="${esc(f.id)}"><ha-icon icon="${esc(f.icon)}"></ha-icon><span>${esc(f.name)}<small>${n} ${n === 1 ? "Raum" : "Räume"} im Dashboard${f.outside ? ", Bereiche ohne Etage" : ""}</small></span></button>${f.outside ? "" : sw(f.id, f.on, f.name)}</div>${f.areas.map((a) => `<div class="fr sub${a.on && f.on ? "" : " out"}${this.f === f.id + "|" + a.id ? " sel" : ""}" data-fr="${esc(f.id + "|" + a.id)}"><span class="fg" data-fg><ha-icon icon="mdi:drag"></ha-icon></span><button class="fn" data-d="xf" data-v="${esc(f.id + "|" + a.id)}"><ha-icon icon="${esc(a.icon)}"></ha-icon><span>${esc(a.name)}</span></button>${sw(f.id + "|" + a.id, a.on, a.name)}</div>`).join("")}</div>`; }).join("") || `<div class="ph">Keine Etagen gefunden. Lege sie in Home Assistant an und ordne die Bereiche zu.</div>`}
      <div class="fbox opt">${opt("shorten_names", "Raumnamen im Gerätenamen weglassen")}${opt("floor_openings", "Offene Fenster und Türen auf der Etage zeigen")}${opt("home_rhythm", "HomeRhythm-Karten nutzen")}${opt("unassigned_view", "Seite „Nicht zugeordnet“ anhängen (nur für Admins)")}${opt("design_button", "Knopf „Gestalten“ auf den Seiten zeigen (nur für Admins)")}<details data-old ${this.old ? "open" : ""}><summary>Alle Felder als Text</summary><div class="tf"></div></details></div>`, panel);
    const ic = p && p.querySelector("[data-icon]"); if (ic) d._picker(ic, S.icon, (v) => { const m = (c.icons = c.icons || {}); if (F.outside && !A) { c.outside = { ...(c.outside || { areas: [] }) }; if (v) c.outside.icon = v; else delete c.outside.icon; } else { const k = Object.keys(m).find((x) => lower(x) === lower(S.name)) || S.name; if (v) m[k] = v; else delete m[k]; } if (!Object.keys(m).length) delete c.icons; d.commit("xicon"); d.render(); });
    const o = st.querySelector("[data-old]"), put = () => { d.ed._sel = { kind: "floors" }; o.querySelector(".tf").append(d.ed._root.querySelector("#main"), d.ed._root.querySelector("#prev")); d._mainIn = true; d.ed._renderMain(); d.ed._root.querySelector("#prev").innerHTML = ""; }; if (this.old) put(); o.addEventListener("toggle", () => { if (o.open === this.old) return; this.old = o.open; if (o.open) put(); else d._freeMain(); });
  }
  _names(ids, map) { return ids.map((i) => ((map || {})[i] || {}).name || i); }
  _setFloors(ids) { const def = Object.values(this.hass.floors || {}).sort((a, b) => (a.level ?? 0) - (b.level ?? 0)).map((f) => f.floor_id); if (JSON.stringify(def) === JSON.stringify(ids)) delete this.cfg.floors; else this.cfg.floors = this._names(ids, this.hass.floors); }
  toggle(k) {
    const [f, a] = k.split("|"), L = this.data(), F = L.find((x) => x.id === f), c = this.cfg, h = this.hass;
    if (!a) { const on = L.filter((x) => x.on && !x.outside).map((x) => x.id); if (F.on && on.length < 2) { this.d.toast("Eine Etage muss bleiben."); return false; } this._setFloors(F.on ? on.filter((x) => x !== f) : [...on, f]); return true; }
    const A = F.areas.find((x) => x.id === a), off = asList(c.areas_off).map((x) => resolveId(h.areas, x, "area_id")).filter(Boolean);
    if (F.outside) { const o = asList((c.outside || {}).areas).map((x) => resolveId(h.areas, x, "area_id")).filter(Boolean); c.outside = { ...(c.outside || {}), areas: this._names(A.on ? o.filter((x) => x !== a) : [...o.filter((x) => x !== a), a], h.areas) }; if (!c.outside.areas.length && Object.keys(c.outside).length === 1) delete c.outside; if (!A.on && off.includes(a)) c.areas_off = this._names(off.filter((x) => x !== a), h.areas); }
    else c.areas_off = this._names(A.on ? [...off, a] : off.filter((x) => x !== a), h.areas); if (!asList(c.areas_off).length) delete c.areas_off; return true;
  }
  order(k, ref, after) {
    const [f, a] = k.split("|"), L = this.data(), h = this.hass, c = this.cfg, put = (l, x, r) => { const o = l.filter((y) => y !== x), i = o.indexOf(r); o.splice(i + (after ? 1 : 0), 0, x); return o; };
    if (!a) { this._setFloors(put(L.filter((x) => x.on && !x.outside).map((x) => x.id), f, ref)); return; }
    const mine = put(L.find((x) => x.id === f).areas.map((x) => x.id), a, ref.split("|")[1]), set = new Set(mine), rest = asList(c.area_order).map((x) => resolveId(h.areas, x, "area_id")).filter((x) => x && !set.has(x)); c.area_order = this._names([...rest, ...mine], h.areas);
  }
  /** Adresse einer Seite: nur speichern, wenn sie vom Namen abweicht, und nie doppelt vergeben */
  path(v) {
    const [f, a] = this.f.split("|"), F = this.data().find((x) => x.id === f), S = a ? F.areas.find((x) => x.id === a) : F, c = this.cfg, p = slug(v), lay = buildLayout(c, this.hass).floors, cur = a ? lay.find((x) => x.floor_id === f).areas.find((x) => x.area_id === a).path : lay.find((x) => x.floor_id === f).path; if (!p || p === cur) return false;
    if (this.d._paths().some((x) => x[0] === p)) { this.d.toast(`Die Adresse „${p}“ gibt es schon.`); return false; }
    c.paths = { ...(c.paths || {}) }; Object.keys(c.paths).forEach((k) => { if (lower(k) === lower(S.name) || k === S.id) delete c.paths[k]; }); if (p !== slug(S.name)) c.paths[S.name] = p; if (!Object.keys(c.paths).length) delete c.paths; this.d.toast("Adresse geändert. Knöpfe, die auf die alte Adresse zeigen, bitte anpassen."); return true;
  }

  // ---- Bedienung; true = erledigt
  click(d) {
    const D = this.d, c = this.cfg, T = this.t && c.templates[this.t], done = () => { D.commit(); D.render(); };
    switch (d.d) {
      case "back": case "tback": if (this.back()) { D.sub = null; D.q = ""; D.render(); return true; } return d.d === "back";
      case "close": this.f = null; this.t = null; this.swap = null; D.sub = null; D.render(); return true;
      case "xt": this.t = d.v; D.render(); scrollTo(0, 0); return true;
      case "xswap": this.swap = +d.v; D.q = ""; D.render(); return true;
      case "pickent": if (this.swap === null || this.swap === undefined) return true; this.ex[this.t] = { ...(this.ex[this.t] || {}), [this.swap]: d.v }; this.swap = null; D.sub = null; D.q = ""; D.render(); return true;
      case "xtnew": { let id = "vorlage", n = 2; while (c.templates[id]) id = `vorlage-${n++}`; c.templates[id] = { label: `Neue Vorlage${n > 2 ? " " + (n - 1) : ""}`, per: "entity", domain: "light", card: { type: "tile", entity: "{entity}", name: "{name}" } }; this.t = id; done(); D.toast("Angelegt am Beispiel Licht. Mit „Gerät tauschen“ siehst du sie an einem anderen Gerät."); return true; }
      case "xdup": { const base = `${this.t}-kopie`; let id = base, n = 2; while (c.templates[id]) id = `${base}-${n++}`; c.templates[id] = { ...clone(T), label: `${T.label} (Kopie)` }; this.t = id; done(); D.toast("Dupliziert. Die Kopie ist noch nirgends im Einsatz."); return true; }
      case "xdel": { const u = this.uses(this.t); if (u.length) { D.toast(`Wird noch verwendet: ${this.useText(u)}. Wähle dort zuerst eine andere Karte.`); return true; } delete c.templates[this.t]; this.t = null; done(); D.toast("Gelöscht. Mit dem Pfeil oben machst du das rückgängig."); return true; }
      case "xjson": try { const x = JSON.parse(D._$("#d-json").value); if (!x || !x.type) throw new Error("„type“ fehlt"); T.card = x; done(); D.toast("Übernommen."); } catch (e) { D._$("#d-jerr").textContent = "Fehler: " + e.message; } return true;
      case "w": this.set({ grid_options: { columns: +d.v } }); return true; case "h": this.set({ grid_options: { rows: d.v === "auto" ? "auto" : +d.v } }); return true; case "sizeauto": this.set({ grid_options: null }); return true; case "color": this.set({ color: d.v || null }); return true;
      case "flag": { const k = d.k, x = T.card; if (k === "features") { const dom = (this.examples(this.t)[0] || {}).domain || this.domainOf(T), on = asList(x.features).length; this.set({ features: on ? null : clone(FEATURES[dom][1]), grid_options: { rows: null } }); } else if (k === "!hide_state") this.set({ hide_state: x.hide_state ? null : true }); else this.set({ [k]: x[k] ? null : true }); return true; }
      case "xf": this.f = this.f === d.v ? null : d.v; D.render(); return true;
      case "xon": if (this.toggle(d.v)) done(); return true;
      case "xopt": if (c[d.v] === false) delete c[d.v]; else c[d.v] = false; done(); return true;
    }
    return false;
  }
  change(t) {
    const v = t.value.trim(), D = this.d;
    if (t.id === "d-xname" && v) { this.cfg.templates[this.t].label = v; D.commit(); D.render(); } if (t.id === "d-xpath") { if (this.path(v)) { D.commit(); } D.render(); } if (t.id === "d-xout") { this.cfg.outside = { ...(this.cfg.outside || { areas: [] }) }; if (v) this.cfg.outside.name = v; else delete this.cfg.outside.name; D.commit(); D.render(); }
  }
  down(e) {
    const D = this.d, rs = e.target.closest("[data-rs]"), g = e.target.closest("[data-fg]"); if (rs && this.t) { const el = rs.parentElement; D._resize(e, el, D.opts(el._conf, el.querySelector(":scope>hui-card")), (o) => this.set({ grid_options: o })); return; } if (!g) return;
    e.preventDefault(); const el = g.closest(".fr"), k = el.dataset.fr, [f, a] = k.split("|"), y0 = e.clientY, clear = () => D.dz.querySelectorAll(".fr.over,.fr.under").forEach((x) => x.classList.remove("over", "under")); let on = false, to = null, bad = false;
    const off = D._track((v) => {
      if (!on && Math.abs(v.clientY - y0) < 6) return; on = true; el.classList.add("drag"); clear(); if (v.clientY < 130) window.scrollBy(0, -12); else if (v.clientY > innerHeight - 70) window.scrollBy(0, 12); const u = D.ed.shadowRoot.elementFromPoint(v.clientX, v.clientY), box = u && u.closest(".fbox"), o = u && (a ? u.closest(".fr") : box && box.querySelector(".fr")); to = null; bad = false; if (!o || o === el || !o.dataset.fr) return;
      const [of, oa] = o.dataset.fr.split("|"), F = this.data().find((x) => x.id === of); if (a ? of !== f || !oa : !F || !F.on || F.outside) { bad = !!a && of !== f; return; } const r = (a ? o : box).getBoundingClientRect(), after = v.clientY > r.top + r.height / 2; to = { ref: a ? o.dataset.fr : of, after }; (a || !after ? o : box.lastElementChild).classList.add(after ? "under" : "over");
    }, () => { off(); el.classList.remove("drag"); clear(); if (!on) return; D._eatClick(); if (to) { this.order(k, to.ref, to.after); D.commit(); D.render(); } else if (bad) D.toast("Zu welcher Etage ein Raum gehört, legst du in Home Assistant fest."); }, () => { off(); el.classList.remove("drag"); clear(); });
  }
}

class HomeCockpitDesign {
  constructor(ed) {
    this.ed = ed; this.hist = []; this.fut = []; this.last = JSON.stringify(ed._cfg);
    this.sel = null; this.open = ""; this.sub = null; this.auto = null; this.A = new HomeCockpitAuto(this); this.L = new HomeCockpitLabels(this); this.R = new HomeCockpitRule(this); this.X = new HomeCockpitTools(this); this.dev = "all"; { const i = deviceInfo(); this.as = Object.keys(VIEW_AS).find((k) => VIEW_AS[k][1] === i.device && VIEW_AS[k][2] === i.system) || (i.device === "phone" ? "iphone" : i.device === "tablet" ? "ipad" : "pc"); } this.pool = new Map(); this.live = new Set(); this.q = "";
    this.dz = document.createElement("div"); this.dz.id = "dz";
    this.dz.innerHTML = `<div class="dbar"></div><div class="dkind" role="group" aria-label="Seitenart"></div><div class="dtabs"></div><div class="dfor"></div><div class="dstrip"></div><div class="dbody"><div class="dstage"></div><div class="dps" style="display:contents"></div></div><div class="dts" role="status"></div>`;
    ed._root.appendChild(this.dz);
    // Die Editor-Ansicht ist vom Typ „panel“: HA schaltet dort Rahmen und Rundung der Karten ab.
    // Auf der Bühne gelten wieder die Werte des Designs (oder der HA-Standard).
    const root = getComputedStyle(document.documentElement);
    ["border-width", "border-radius", "box-shadow", "border-color", "background"].forEach((k) => this._$(".dstage").style.setProperty(`--ha-card-${k}`, root.getPropertyValue(`--ha-card-${k}`).trim() || "initial"));
    this.dz.addEventListener("click", (e) => this._click(e));
    this.dz.addEventListener("input", (e) => this._input(e));
    this.dz.addEventListener("change", (e) => this._change(e));
    this.dz.addEventListener("focusin", () => { this.tag = null; });
    this.dz.addEventListener("pointerdown", (e) => this._down(e));
    this.dz.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target.classList.contains("shd")) { e.preventDefault(); const t = e.target.parentElement.dataset; if (t.k) this.A.select(t.k); else if (t.p) this._select(t.p); }
      if (e.key === "Escape" && this.sel) { this._close(); }
    });
    this._ro = new ResizeObserver(() => { if (this.tool) return; const n = this._cols(); if (n !== this.nCols) this._stage(); });
    this._ro.observe(this._$(".dstage"));
  }

  // ---- Geräte: „Gestalten für“ (dev) und „Ansehen als“ (as)
  get asDev() { const a = VIEW_AS[this.as]; return { device: a[1], system: a[2] }; }
  /** Zustand der Karte auf Gerät k speichern: nur der Unterschied zur gemeinsamen Fassung */
  putDev(raw, k, eff) {
    const diff = {}, same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
    if (eff) for (const q of new Set([...Object.keys(raw), ...Object.keys(eff)])) {
      if (isOwnKey(q) || q === "cards" || same(raw[q], eff[q])) continue;
      if (q === "grid_options" && eff[q]) { const g = {}, a = raw[q] || {}; for (const x of new Set([...Object.keys(a), ...Object.keys(eff[q])])) if (!same(a[x], eff[q][x])) g[x] = eff[q][x] ?? null; diff[q] = g; } else diff[q] = eff[q] === undefined ? null : clone(eff[q]);
    }
    const o = { ...(raw.hc_device || {}) }; if (Object.keys(diff).length) o[k] = diff; else delete o[k]; if (Object.keys(o).length) raw.hc_device = o; else delete raw.hc_device;
  }
  /** Für alle geändert: die Abweichung des angesehenen Geräts bei denselben Werten aufheben */
  clearDev(raw, keys) { const k = this.asDev.device, o = (raw.hc_device || {})[k]; if (!o) return; keys.forEach((q) => delete o[q]); if (!Object.keys(o).length) delete raw.hc_device[k]; if (!Object.keys(raw.hc_device).length) delete raw.hc_device; }
  /** Arbeitsfassung einer festen Karte; beim Merken wandert sie in die gemeinsame Karte oder in die Abweichung */
  work(raw) { if (!raw) return raw; if (this.dev === "all") { this._w = { raw, was: clone(raw) }; return raw; } const e = clone(this.effOf(raw)); this._w = { raw, e, k: this.dev }; return e; }
  effOf(raw, k = this.dev === "all" ? this.asDev.device : this.dev) { return noOwn(mergeLook(raw, (raw.hc_device || {})[k])); }
  _flush() { const w = this._w; this._w = null; if (!w) return; if (w.e) { if (w.e.entity !== undefined) w.raw.entity = w.e.entity; this.putDev(w.raw, w.k, w.e); return; } if (!w.raw.hc_device) return; this.clearDev(w.raw, [...new Set([...Object.keys(w.raw), ...Object.keys(w.was)])].filter((q) => !isOwnKey(q) && q !== "cards" && JSON.stringify(w.raw[q]) !== JSON.stringify(w.was[q]))); }
  copyOf(p) { const x = clone(this.get(p)), walk = (c) => { delete c.hc_id; asList(c.cards).forEach(walk); }; walk(x); return x; }
  contOf(l) { return l.includes("/") ? this.get(l) : this.conts[+l]; }
  /** Karten in der Reihenfolge des angesehenen Geräts: [{ c, i }] mit i = Stelle in der gemeinsamen Liste */
  seq(cont) { return orderBy(asList(cont.cards).map((c, i) => ({ c, i })), (cont.hc_order || {})[this.asDev.device], (x) => x.c && x.c.hc_id); }
  /** Reihenfolge nur für dieses Gerät ändern */
  moveDev(l, i, before) {
    const cont = this.contOf(l), list = this.seq(cont).map((x) => x.c), c = asList(cont.cards)[i], ref = before === null ? null : cont.cards[before]; if (ref === c) return false;
    const all = JSON.stringify(this.cfg); let n = 1; list.forEach((x) => { if (!x.hc_id) { while (all.includes(`"k${n}"`)) n++; x.hc_id = `k${n++}`; } });
    list.splice(list.indexOf(c), 1); const at = ref ? list.indexOf(ref) : list.length; list.splice(at, 0, c); cont.hc_order = { ...(cont.hc_order || {}), [this.dev]: list.map((x) => x.hc_id) }; return true;
  }
  baseOrder(...ls) { ls.forEach((l) => { const c = this.contOf(l); if (c && c.hc_order) { delete c.hc_order[this.asDev.device]; if (!Object.keys(c.hc_order).length) delete c.hc_order; } }); }
  nextOnly(only, key, v) {
    const all = Object.keys(key === "device" ? DEV_KIND : DEV_SYS), cur = only && only[key] ? asList(only[key]) : all, now = all.filter((x) => (x === v ? !cur.includes(x) : cur.includes(x)));
    if (!now.length) { this.toast("Eins muss bleiben. Sonst wäre die Karte nirgends zu sehen."); return undefined; }
    const o = { ...(only || {}) }; if (now.length === all.length) delete o[key]; else o[key] = now; return Object.keys(o).length ? o : null;
  }
  _onlyForm(only) {
    const row = (key, map) => `<div class="ck">${Object.entries(map).map(([v, [l, i]]) => `<button data-d="only" data-k="${key}" data-v="${v}" aria-pressed="${!(only && only[key]) || asList(only[key]).includes(v)}"><ha-icon icon="mdi:${i}"></ha-icon>${l}</button>`).join("")}</div>`;
    return `<details ${only ? "open" : ""} data-det="only"><summary>Anzeigen auf: ${only ? "nur " + esc(onlyText(only)) : "allen Geräten"}</summary><div style="display:grid;gap:8px;padding-bottom:10px">${row("device", DEV_KIND)}${row("system", DEV_SYS)}${this.dev === "all" ? "" : `<div class="nt">Diese Auswahl gilt immer für alle Geräte gemeinsam.</div>`}</div></details>`;
  }

  _$(s) { return this.dz.querySelector(s); }
  get cfg() { return this.ed._cfg; }
  get pages() { return ["views_before", "views_after"].flatMap((key) => asList(this.cfg[key]).map((view, v) => ({ key, v, view }))); }
  get page() { return this.auto ? { key: null, v: null, view: this.auto.view } : this.pages.find((p) => p.view.path === this.path) || this.pages[0]; }
  /** Automatische Seiten (Etagen, Räume) mit ihrem Pfad; Handseiten mit gleichem Pfad zählen als feste Seiten */
  autos(gen) {
    const { floors } = buildLayout(this.cfg, this.ed._hass), mk = (o) => ({ ...o, view: { title: o.title, path: o.path, icon: o.icon, sections: [] } });
    const fl = floors.filter((f) => !f.hand).map((f) => mk({ gen: "floor", floor: f, title: f.name, path: f.path, icon: f.icon })), rm = floors.flatMap((f) => f.areas.filter((a) => !a.hand).map((a) => mk({ gen: "room", floor: f, area: a, title: a.name, path: a.path, icon: a.icon }))), pg = asList(this.cfg.pages).map((x, p) => mk({ gen: "page", p, title: x.title, path: x.path || slug(x.title), icon: x.icon }));
    return gen === "floor" ? fl : gen === "room" ? rm : gen === "page" ? pg : [...pg, ...fl, ...rm];
  }
  /** „Alle Räume“ und „Alle Etagen“: keine echten Seiten, nur zum Gestalten. Die Adresse beginnt deshalb mit „*“ */
  alls() {
    const rm = this.autos("room"), fl = this.autos("floor"), big = [...fl].sort((a, b) => b.floor.areas.length - a.floor.areas.length)[0], mk = (o, title, path) => (o ? [{ ...o, all: true, title, path, view: { title, path, icon: o.icon, sections: [] } }] : []);
    return [...mk(rm[0], "Alle Räume", "*raeume"), ...mk(big, "Alle Etagen", "*etagen")];
  }
  /** Echte Adresse zu dieser Ansicht (für Schließen und Speichern) */
  get real() { return this.auto && this.auto.all ? (this.auto.gen === "room" ? this.auto.area : this.auto.floor).path : this.path; }
  /** Aktuelle Seite bestimmen: feste Seite, sonst Etage oder Raum */
  _locate() { this.auto = this.pages.some((p) => p.view.path === this.path) ? null : [...this.autos(), ...this.alls()].find((a) => a.path === this.path) || null; if (!this.auto && !this.pages.length) this.auto = this.autos()[0] || null; if (this.auto || this.pages.some((p) => p.view.path === this.path)) this._pg = this.auto && this.auto.gen === "page" ? this.auto.p : undefined; return !!(this.auto || this.pages.length); }
  get view() { return this.page.view; }
  get conts() { return this.ed._containers(this.view); }

  start(path) {
    this.path = path; if (!this._locate()) return false;
    this.path = this.page.view.path; this.sel = null; this.open = ""; this.sub = null;
    this.ed._root.classList.add("design"); this.active = true;
    this.last = JSON.stringify(this.cfg); this.render(); return true;
  }
  stop() { this.active = false; this.tool = null; this._freeMain(); this.ed._root.classList.remove("design"); this.ed._renderAll(); }

  // ---- Zugriff über Pfade
  list(p) { const [s, ...r] = String(p).split("/").map(Number); let l = this.conts[s]; if (!l) return null; l.cards = asList(l.cards); l = l.cards;
    for (const i of r) { if (!l[i]) return null; l[i].cards = asList(l[i].cards); l = l[i].cards; } return l; }
  split(p) { const i = p.lastIndexOf("/"); return [p.slice(0, i), +p.slice(i + 1)]; }
  get(p) { if (!p || !p.includes("/")) return null; const [l, i] = this.split(p); const a = this.list(l); return a ? a[i] : null; }
  find(card) { const walk = (l, pre) => { for (let i = 0; i < l.length; i++) { if (l[i] === card) return pre + "/" + i; if (this.isGroup(l[i])) { const x = walk(asList(l[i].cards), pre + "/" + i); if (x) return x; } } return null; };
    for (let s = 0; s < this.conts.length; s++) { const x = walk(asList(this.conts[s].cards), String(s)); if (x) return x; } return null; }
  isGroup(c) { return !!(c && GROUP_TYPES[c.type] && Array.isArray(c.cards) && !isPopupCard(c)); }
  inGrid(p) { return Array.isArray(this.view.sections) && p.split("/").length === 2; }
  label(c) { if (this.isGroup(c)) return c.title || "Gruppe"; const l = this.ed._cardLabel(c); return c && l === String(c.type).replace("custom:", "") ? cardName(c.type) : l; }

  // ---- Verlauf: gemerkt wird der Stand VOR der Änderung; Tippen im selben Feld zählt als ein Schritt
  commit(tag) {
    this._flush();
    const now = JSON.stringify(this.cfg); if (now === this.last) return false;
    if (!tag || tag !== this.tag) { this.hist.push(this.last); if (this.hist.length > 80) this.hist.shift(); }
    this.tag = tag || null; this.fut = []; this.last = now; this._dirty(); return true;
  }
  _dirty() { this.ed._dirty = this.last !== JSON.stringify(this.ed._norm); this._bar(); }
  _step(from, to) {
    if (this.tool) this.X.swap = null; if (!from.length) return; to.push(this.last); this.last = from.pop(); this.ed._cfg = JSON.parse(this.last); this.tag = null;
    if (this.sel && this.sel.p && !this.get(this.sel.p)) this.sel = null; if (this.sel && this.sel.s !== undefined && !this.conts[this.sel.s]) this.sel = null; this._locate();
    if (this.sel && (this.sel.b || this.sel.b2) && !this.A.blk(this.sel.b || this.sel.b2)) this.sel = null;
    if (!this.auto && this._pg !== undefined && this.cfg.pages.length && !this.pages.some((p) => p.view.path === this.path)) { const pg = this.cfg.pages[Math.min(this._pg, this.cfg.pages.length - 1)]; this.path = pg.path || slug(pg.title); this._locate(); } // Pfad gibt es nach dem Zurück nicht mehr: dieselbe Regelseite nehmen
    if (this.open && !this.isGroup(this.get(this.open))) this.open = ""; this.sub = null; this._dirty(); this.render(); }
  async changed(tag, panel = true) { if (!this.commit(tag)) return; const w = this._stage(); if (this.auto) await w; if (panel) this._panel(); }
  /** Änderung aus einem eingesetzten Formular des Editor-Tabs (Regel, verknüpfte Seite) */
  fromEditor() {
    if (this.tool === "floors") { clearTimeout(this._ft); this._ft = setTimeout(() => { if (this.commit("ed:floors")) this._bar(); }, 50); return; }
    const act = this.ed.shadowRoot.activeElement, link = this.sel && this.sel.page, had = link && !!this.dz.querySelector("[data-main=hpage]");
    if (!this.commit(act && act.id ? "ed:" + act.id : null)) return;
    if (this.tool) return;
    if (this.auto && this.auto.gen === "page") { const pg = this.cfg.pages[this.auto.p]; if (pg) this.path = pg.path || slug(pg.title); }
    clearTimeout(this._et); this._et = setTimeout(() => {
      if (!this.active) return;
      if (had && (!this.pages.some((p) => p.view.path === this.path) || !this.view.link)) { this.path = this.page.view.path; this.sel = null; this.render(); return; }
      this._tabs(); this._stage(); const t = this.auto && this.sel && this.sel.b && this._$(".dp header b"); if (t) t.textContent = this.A.name(this.sel.b);
    }, 300);
  }
  toast(t) { const b = this._$(".dts"); b.innerHTML = `<div class="dtoast">${esc(t)}</div>`; clearTimeout(this._tt); this._tt = setTimeout(() => { b.innerHTML = ""; }, 4200); }

  // ---- Zeichnen
  render() { this._freeMain(); this.dz.classList.toggle("dkm", !!(this.ed._hass.themes && this.ed._hass.themes.darkMode)); this._locate(); this.dz.classList.toggle("tool", !!this.tool); this._bar(); this._tabs(); if (this.tool) { this._toolView(); return; } const w = this._stage(); if (this.auto) w.then(() => this._panel()); else this._panel(); }
  _bar() {
    const lab = this.tool === "labels", canUndo = lab ? this.L.hist.length : this.hist.length;
    this._$(".dbar").innerHTML = `<button data-d="quit" aria-label="Schließen"><ha-icon icon="mdi:close"></ha-icon></button><b>Gestalten</b>
      <button data-d="undo" aria-label="Rückgängig" ${canUndo ? "" : "disabled"}><ha-icon icon="mdi:undo"></ha-icon></button>
      <button data-d="redo" aria-label="Wiederholen" ${!lab && this.fut.length ? "" : "disabled"}><ha-icon icon="mdi:redo"></ha-icon></button>
      <button data-d="gear" aria-label="Alle Einstellungen" aria-pressed="${!!this.tool}"><ha-icon icon="mdi:cog"></ha-icon></button>
      <button class="save" data-d="save">${this.ed._dirty ? "Speichern" : "Fertig"}</button>`;
  }
  /** Alles, was nicht zu einer einzelnen Seite gehört. Die Formulare sind die des Editor-Tabs, nur hierher geholt. */
  _toolView() {
    this._freeMain(); this._$(".dps").innerHTML = ""; this._$(".dbody").classList.remove("has"); this._stamp = (this._stamp || 0) + 1;
    const st = this._$(".dstage"), t = TOOLS.find((x) => x[0] === this.tool), box = document.createElement("div"); box.className = "dtool";
    const head = (h, sub) => `<header><button data-d="tback" aria-label="Zurück"><ha-icon icon="mdi:arrow-left"></ha-icon></button><div><b>${h}</b><small>${sub}</small></div></header>`;
    if (!t) {
      let bak = false; try { bak = !!localStorage.getItem(this.ed._backupKey()); } catch (e) { /* kein Speicher */ }
      box.innerHTML = head("Einstellungen", `HomeCockpit ${VERSION}`) + `<div class="tm">${TOOLS.map(([k, l, s, i]) => `<button data-d="tool" data-v="${k}"><ha-icon icon="mdi:${i}"></ha-icon><span>${l}<small>${s}</small></span></button>`).join("")}
        <button data-d="restore" ${bak ? "" : "disabled"}><ha-icon icon="mdi:backup-restore"></ha-icon><span>Letzte Sicherung laden<small>${bak ? "Stand vor dem letzten Speichern in diesem Browser. Gilt erst nach „Speichern“." : "In diesem Browser gibt es noch keine Sicherung."}</small></span></button>
        <label class="lbl2"><ha-icon icon="mdi:devices"></ha-icon><span>Dieses Gerät<small>Erkannt: ${DEV_KIND[detectDevice().device][0]}, ${DEV_SYS[detectDevice().system][0]}. Stimmt das nicht, wähle hier die Geräteart (nur für diesen Browser).</small></span><select data-k="devown" aria-label="Geräteart">${[["", "automatisch"], ...Object.entries(DEV_KIND).map(([k, x]) => [k, x[0]])].map(([k, l]) => { let o = ""; try { o = localStorage.getItem(DEVICE_KEY) || ""; } catch (e) { /* kein Speicher */ } return `<option value="${k}" ${k === o ? "selected" : ""}>${l}</option>`; }).join("")}</select></label>
        <button data-d="classic"><ha-icon icon="mdi:form-select"></ha-icon><span>Bisheriger Editor<small>Alle Formulare wie vor 0.4</small></span></button></div>`;
    } else if (t[0] === "labels") { if (!this.L.reg) { box.innerHTML = head(t[1], "Lädt …"); st.replaceChildren(box); this.L.open().then(() => { if (this.tool === "labels") this.L.redraw(); }); } else this._labelView(); return; }
    else if (["templates", "floors"].includes(t[0])) { this.X.view(st); return; }
    else if (t[0] === "seiten") box.innerHTML = head(t[1], t[2]) + this._toolPages();
    else { box.innerHTML = head(t[1], t[2]) + `<div class="tf"></div>`; this.ed._sel = { kind: t[0] }; box.querySelector(".tf").append(this.ed._root.querySelector("#main"), this.ed._root.querySelector("#prev")); this._mainIn = true; }
    st.replaceChildren(box); if (this._mainIn) { this.ed._renderMain(); this.ed._root.querySelector("#prev").innerHTML = ""; }
  }
  _labelView() {
    if (this.tool !== "labels") return; const st = this._$(".dstage"), old = this._$(".dp"), y = old ? old.scrollTop : 0;
    st.innerHTML = `<div class="dtool wide">${this.L.html(`<header><button data-d="tback" aria-label="Zurück"><ha-icon icon="mdi:arrow-left"></ha-icon></button><div><b>Labels zuordnen</b><small>Geräte auswählen, dann Label oder Bereich setzen</small></div></header>`)}</div>`;
    const p = this.L.panel(); this._$(".dbody").classList.toggle("has", !!p); this._$(".dps").innerHTML = p ? `<aside class="dp" aria-label="Labels und Bereich">${p}</aside>` : ""; const n = this._$(".dp"); if (n) n.scrollTop = y; this._bar();
  }
  _toolPages() {
    const row = (key, i, o, path, title, sub, side) => `<div class="li"><button class="to" data-d="topen" data-path="${esc(path)}"><b>${esc(title)}</b><small>${esc(sub)}</small></button>
      <button class="db" data-d="tmv" data-key="${key}" data-i="${i}" data-n="-1" aria-label="${esc(title)} nach oben" ${i ? "" : "disabled"}><ha-icon icon="mdi:arrow-up"></ha-icon></button><button class="db" data-d="tmv" data-key="${key}" data-i="${i}" data-n="1" aria-label="${esc(title)} nach unten" ${i < o - 1 ? "" : "disabled"}><ha-icon icon="mdi:arrow-down"></ha-icon></button><button class="db" data-d="tside" data-key="${key}" data-i="${i}">${side}</button></div>`;
    const fix = (key, side) => asList(this.cfg[key]).map((v, i, l) => row(key, i, l.length, v.path, v.title || v.path, `/${v.path}${v.link ? ", verknüpft" : ""}${v.subview ? ", Unterseite" : ""}`, side)).join("") || `<div class="nt">Keine.</div>`;
    const { floors } = buildLayout(this.cfg, this.ed._hass);
    return `<h3>Eigene Seiten, vor den Etagen</h3>${fix("views_before", "nach hinten")}<h3>Etagen und Räume</h3><div class="nt">${floors.map((f) => `${esc(f.name)} (${f.areas.length} ${f.areas.length === 1 ? "Raum" : "Räume"})`).join(", ") || "Keine Etagen"}. Reihenfolge und Auswahl stehen unter „Etagen und Räume“.</div>
      <h3>Regelseiten</h3>${this.cfg.pages.map((p, i, l) => row("pages", i, l.length, p.path || slug(p.title), p.title, `/${p.path || slug(p.title)}, ${asList(p.blocks).length} ${asList(p.blocks).length === 1 ? "Baustein" : "Bausteine"}${p.position === "end" ? ", ganz hinten" : ""}`, p.position === "end" ? "nach vorne" : "nach hinten")).join("") || `<div class="nt">Keine.</div>`}
      <h3>Eigene Seiten, nach den Etagen</h3>${fix("views_after", "nach vorne")}<div class="rw">${this._b("tnew", "plus", "Eigene Seite", 'data-v="fixed"')}${this._b("tnew", "plus", "Regelseite", 'data-v="page"')}</div>`;
  }
  _tabs() {
    const kind = this.auto ? this.auto.gen : "fixed", tabs = this.auto ? this.autos(kind) : this.pages;
    this._$(".dkind").innerHTML = [["fixed", "Eigene Seiten"], ["page", "Regelseiten"], ["floor", "Etagen"], ["room", "Räume"]].map(([k, l]) => `<button data-d="kind" data-v="${k}" aria-pressed="${k === kind}">${l}</button>`).join("");
    this._$(".dstrip").classList.toggle("all", !!(this.tool ? this.tool === "templates" && this.X.t : this.auto && this.auto.all)); this._$(".dstage").classList.toggle("all", !!(!this.tool && this.auto && this.auto.all)); this._$(".dtabs").innerHTML = (["room", "floor"].includes(kind) ? this.alls().filter((x) => x.gen === kind).map((x) => `<button class="alltab" data-d="tab" data-path="${x.path}" aria-pressed="${x.path === this.path}">${x.title}</button>`).join("") : "") + tabs.map((p) => `<button data-d="tab" data-path="${esc(p.view.path)}" aria-pressed="${this.auto ? p.path === this.auto.path : p.view === this.view}">${esc(p.view.title || p.view.path)}</button>`).join("")
      + (this.auto && kind !== "page" ? "" : `<button data-d="newpage" aria-label="${kind === "page" ? "Neue Regelseite" : "Neue feste Seite"}"><ha-icon icon="mdi:plus"></ha-icon></button>`);
    const on = this._$(".dtabs [aria-pressed=true]"), bar = this._$(".dtabs"); if (on) bar.scrollLeft = on.offsetLeft - bar.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2;
    const v = this.view, sec = Array.isArray(v.sections);
    this._$(".dfor").innerHTML = `<div><span>Gestalten für</span><div class="sg" role="group" aria-label="Gestalten für">${[["all", "Alle"], ["tablet", "Tablet"], ["phone", "Handy"]].map(([k, l]) => `<button data-d="devfor" data-v="${k}" aria-pressed="${this.dev === k}">${l}</button>`).join("")}</div></div>
      <label><span>Ansehen als</span><select data-k="devas" aria-label="Ansehen als">${Object.entries(VIEW_AS).filter(([, x]) => this.dev === "all" || x[1] === this.dev).map(([k, x]) => `<option value="${k}" ${k === this.as ? "selected" : ""}>${x[0]}</option>`).join("")}</select></label>`;
    this._$(".dstrip").innerHTML = this.ask ? `<span><b>Änderungen verwerfen?</b> Sie sind noch nicht gespeichert.</span><button class="db" data-d="quit2">Verwerfen</button><button class="db pri" data-d="stay">Weiter gestalten</button>`
      : `<span>${["templates", "floors"].includes(this.tool) ? this.X.strip() : this.tool === "labels" ? "<b>Wirkt direkt in Home Assistant,</b> aber erst, wenn du dort auf Speichern tippst." : this.tool ? "<b>Einstellungen für das ganze Dashboard.</b> Änderungen gelten erst nach „Speichern“." : this.dev !== "all" ? `<b>Nur am ${DEV_KIND[this.dev][0]}.</b> Größe, Farbe, Platz und Ausblenden weichen dort ab. Geräte, Regeln und neue Karten bleiben gemeinsam.` : this.auto ? (this.auto.all ? (this.A.room ? "<b>Vorlage für alle Räume.</b> Was du hier änderst, gilt überall. Die Geräte sind Beispiele aus mehreren Räumen." : "<b>Vorlage für alle Etagen.</b> Was du hier änderst, gilt auf jeder Etage.") : this.A.isPage ? "<b>Regelseite.</b> Passende neue Geräte erscheinen von selbst. Überschrift antippen: Regel. Karte antippen: Aussehen." : this.A.room ? "<b>Automatische Raumseite.</b> Neue Geräte erscheinen von selbst. Karte antippen, um ihr Aussehen zu ändern." : "<b>Automatische Etagenseite.</b> Neue Räume erscheinen von selbst. Knopf antippen, um sein Aussehen zu ändern.") : v.link ? `<b>Verknüpfte Seite.</b> Kommt live aus dem Dashboard „${esc(v.link.dashboard || "Übersicht")}“ und wird dort bearbeitet.` : sec ? "<b>Feste Seite.</b> Karte antippen zum Ändern, am Griff ziehen zum Verschieben."
        : "<b>Seite ohne Raster.</b> Reihenfolge und Inhalt lassen sich ändern, die Größe erst nach dem Umwandeln."}</span>${!this.tool && !this.auto && !v.link && !sec ? `<button class="db" data-d="tosec">In Raster umwandeln</button>` : ""}${!this.tool && !this.auto && v.link ? `<button class="db pri" data-d="linkgo">Dort bearbeiten</button>` : ""}${this.tool ? "" : `<button class="db" data-d="page">Seite einstellen</button>`}`;
  }
  _cols() {
    if (this.asDev.device === "phone") return 1;
    if (this.auto && this.auto.gen === "page") { const pg = this.cfg.pages[this.auto.p] || {}, n = (this.A.cols || []).length + 1; return Math.max(1, Math.min(+pg.max_columns || +this.cfg.max_columns || 3, Math.floor((this._$(".dstage").clientWidth - 8) / 292), n)); }
    if (this.auto) return Math.max(1, Math.min(+this.cfg.max_columns || 2, Math.floor((this._$(".dstage").clientWidth - 8) / 292), this.A.room || this.cfg.floor_openings !== false ? 2 : 1));
    const v = this.view, w = this._$(".dstage").clientWidth - 40, mc = +v.max_columns || (Array.isArray(v.sections) ? 4 : 3);
    const total = Array.isArray(v.sections) ? v.sections.reduce((n, s) => n + (+s.column_span || 1), 0) : v.type === "panel" ? 1 : asList(v.cards).length;
    return Math.max(1, Math.min(mc, Math.floor((w + 32) / 292), total || 1));
  }
  /** Karten-Element wiederverwenden, solange die Konfiguration gleich ist – sonst flackert alles bei jeder Änderung */
  _el(conf) {
    const { grid_options, layout_options, ...rest } = conf, key = JSON.stringify(rest), have = this._old.get(key);
    let el = have && have.shift();
    if (el) { if (JSON.stringify(el.config) !== JSON.stringify(conf)) el.config = clone(conf); }
    else {
      el = document.createElement("hui-card"); el.hass = this.ed._hass; el.preview = true; el.config = clone(conf);
      el.addEventListener("card-updated", (e) => { e.stopPropagation(); this._sizeSoon(); });
      try { if (el.load) el.load(); } catch (e) { console.warn(LOG, "Karte nicht ladbar", conf.type, e); }
    }
    if (!this.pool.has(key)) this.pool.set(key, []); this.pool.get(key).push(el); this.live.add(el); return el;
  }
  setHass(h) { this.live.forEach((el) => { el.hass = h; }); if (this.tool === "labels" && this.L._h && h.entities !== this.L._h.entities && !this.L.busy) { clearTimeout(this._lt); this._lt = setTimeout(() => { if (this.tool === "labels" && !this.L.busy) this.L.redraw(); }, 600); } }
  opts(card, el) {
    let o = {}; try { o = (el && el.getGridOptions && el.getGridOptions()) || {}; } catch (e) { o = {}; }
    if (card.type === BLOCK_CARD) o = { columns: 12, rows: "auto" };
    o = { columns: 12, rows: "auto", ...o, ...(card.grid_options || {}) };
    if (typeof o.rows === "number") o.rows = Math.min(Math.max(o.rows, o.min_rows || 1), o.max_rows || 99);
    if (typeof o.columns === "number") o.columns = Math.min(Math.max(o.columns, o.min_columns || 1), o.max_columns || 99);
    return o;
  }
  _size(cell) {
    const c = cell._conf || this.get(cell.dataset.p); if (!c || cell.dataset.g !== "1") return;
    const o = this.opts(c, cell.querySelector(":scope>hui-card"));
    cell.classList.toggle("full", o.columns === "full"); cell.classList.toggle("fit", typeof o.rows === "number");
    cell.style.setProperty("--c", o.columns === "full" ? 12 : o.columns); cell.style.setProperty("--r", typeof o.rows === "number" ? o.rows : 1);
  }
  _sizes() {
    this.dz.querySelectorAll(".cell[data-g='1']").forEach((c) => this._size(c));
    // Karten, die gerade nichts zeichnen (Bedingung nicht erfüllt): Name statt Leere
    this.dz.querySelectorAll(".dstage .cell").forEach((c) => { const el = c.querySelector(":scope>hui-card"), old = c.querySelector(":scope>.nix"); if (!el) return; const none = !el.firstElementChild || el.firstElementChild.offsetHeight < 6;
      if (none && !old) c.insertAdjacentHTML("afterbegin", `<div class="ph nix"><b>${esc(this.label(c._conf || {}))}</b><div class="small">zeigt gerade nichts an</div></div>`); else if (!none && old) old.remove(); });
  }
  _sizeSoon() { clearTimeout(this._st); this._st = setTimeout(() => this._sizes(), 60); }

  _cell(c, p) {
    const d = document.createElement("div"); d.className = "cell"; d.dataset.p = p; d.dataset.g = this.inGrid(p) ? "1" : "0"; const dv = this.asDev, show = (d._conf = devCard(c, dv));
    const grp = this.isGroup(c), opened = grp && (this.open === p || this.open.startsWith(p + "/"));
    if (opened) {
      d.classList.add("open"); const g = document.createElement("div"); g.dataset.l = p;
      g.className = "gin" + (c.type === "horizontal-stack" ? " h" : c.type === "grid" ? " g" : ""); if (c.type === "grid") g.style.setProperty("--gc", c.columns || 3);
      this.seq(c).forEach((x) => g.appendChild(this._cell(x.c, p + "/" + x.i)));
      if (!c.cards.length) g.innerHTML = `<div class="ph">Leere Gruppe – zieh Karten hier hinein.</div>`;
      d.appendChild(g);
    } else if (isPopupCard(c)) d.insertAdjacentHTML("beforeend", `<div class="ph"><b>Pop-up: ${esc(c.name || c.title || c.hash || (asList(c.cards).find(isPopupCard) || {}).name || "")}</b><div class="small">Öffnet sich im Dashboard, hier nur als Platzhalter</div></div>`);
    else if (c.type === BLOCK_CARD) {
      const g = document.createElement("div"); g.className = "dgrid"; d.appendChild(g); d.insertAdjacentHTML("beforeend", `<span class="tag">automatisch</span>`); this._fillBlock(g, c);
    } else d.appendChild(this._el(show));
    d.classList.toggle("gone", !showsOn(c.hc_only, dv));
    if (c.hc_only) d.insertAdjacentHTML("beforeend", `<span class="tag c">nur ${esc(onlyText(c.hc_only))}</span>`); else if ((c.hc_device || {})[dv.device]) d.insertAdjacentHTML("beforeend", `<span class="tag own">am ${DEV_KIND[dv.device][0]} anders</span>`); else if (c.visibility) d.insertAdjacentHTML("beforeend", `<span class="tag c">bedingt</span>`);
    if (grp) d.classList.add("isgrp");
    if (opened) d.insertAdjacentHTML("beforeend", `<button class="gtag" data-d="gsel" data-path="${p}">${esc(this.label(c))}</button>`);
    d.insertAdjacentHTML("beforeend", `<div class="shd" tabindex="0" role="button" aria-label="${esc(this.label(c))}"></div><span class="grip" data-grip></span>${this.inGrid(p) ? `<span class="rs" data-rs></span>` : ""}`);
    return d;
  }
  async _fillBlock(g, c) {
    const key = JSON.stringify([c.block, this.as]), stamp = this._stamp;
    this._blk = this._blk || new Map();
    if (!this._blk.has(key)) {
      const ents = collectEntities(this.ed._hass).filter((e) => !excludedWhy(e, this.cfg));
      this._blk.set(key, await sectionFromBlocks(assignBlocks(ents, [c.block], this.ed._ctx).result, null, { ...this.cfg, _dev: this.asDev }));
    }
    if (stamp !== this._stamp) return;
    const cards = this._blk.get(key);
    if (!cards.length) g.innerHTML = `<div class="ph" style="grid-column:1/-1">Keine Treffer – Regel anpassen.</div>`;
    cards.forEach((x) => { const d = document.createElement("div"); d.className = "cell"; d.dataset.g = "1"; d._conf = x; d.appendChild(this._el(x)); g.appendChild(d); });
    this._sizeSoon();
  }
  _stage() {
    this._locate(); this._$(".dstage").classList.toggle("isphone", this.asDev.device === "phone"); if (this.auto) return this.A.stage().catch((e) => { console.error(LOG, e); this.toast("Diese Seite lässt sich nicht zeigen: " + e.message); });
    const st = this._$(".dstage"), v = this.view, n = (this.nCols = this._cols());
    this._stamp = (this._stamp || 0) + 1; this._old = this.pool; this.pool = new Map(); this.live = new Set(); this._blkClean();
    const box = document.createElement("div"); box.className = "dcont"; box.style.gridTemplateColumns = `repeat(${n},minmax(0,1fr))`; box.style.maxWidth = n * 500 + (n - 1) * 32 + "px";
    if (v.link) { this._linked(box, v, this._stamp); }
    else if (Array.isArray(v.sections)) v.sections.forEach((s, si) => {
      const span = Math.min(+s.column_span || 1, n), el = document.createElement("section");
      el.className = "dsec"; el.dataset.s = si; el.style.gridColumn = `span ${span}`;
      el.innerHTML = `<button class="dsh" data-d="sec" data-s="${si}"><span>Abschnitt ${si + 1}${s.title ? " · " + esc(s.title) : ""}</span><ha-icon icon="mdi:pencil" style="--mdc-icon-size:18px"></ha-icon></button><div class="dgrid" data-l="${si}" style="--span:${span}"></div>`;
      const g = el.lastElementChild; this.seq(s).forEach(({ c, i }) => g.appendChild(this._cell(c, si + "/" + i)));
      if (s.hc_only) { el.classList.toggle("gone", !showsOn(s.hc_only, this.asDev)); el.querySelector(".dsh span").insertAdjacentHTML("beforeend", ` <small>nur ${esc(onlyText(s.hc_only))}</small>`); }
      g.insertAdjacentHTML("beforeend", `<button class="dadd" data-d="add" data-l="${si}"><ha-icon icon="mdi:plus"></ha-icon>Karte</button>`); box.appendChild(el);
    });
    else {
      const cols = [...Array(n)].map(() => { const c = document.createElement("div"); c.className = "gin"; c.dataset.l = "0"; box.appendChild(c); return c; });
      this.seq(v).forEach(({ c, i }, j) => cols[j % n].appendChild(this._cell(c, "0/" + i)));
      cols[0].insertAdjacentHTML("beforeend", `<button class="dadd" data-d="add" data-l="0"><ha-icon icon="mdi:plus"></ha-icon>Karte</button>`);
    }
    st.replaceChildren(box);
    if (Array.isArray(v.sections)) st.insertAdjacentHTML("beforeend", `<div style="margin:20px auto 0;max-width:${box.style.maxWidth}"><button class="db" data-d="secadd"><ha-icon icon="mdi:plus"></ha-icon>Abschnitt</button></div>`);
    this._sizes(); this._mark(); clearTimeout(this._s2); this._s2 = setTimeout(() => this._sizes(), 500);
  }
  /** Verknüpfte Seite: echte Karten zum Ansehen, bearbeitet wird im Ursprungs-Dashboard */
  async _linked(box, v, stamp) {
    box.innerHTML = `<div class="ph" style="grid-column:1/-1">Lädt …</div>`; const src = await resolveLinked(v, this.ed._hass); if (stamp !== this._stamp || !box.isConnected) return;
    const secs = Array.isArray(src.sections) ? src.sections : [{ cards: asList(src.cards) }], w = this._$(".dstage").clientWidth - 40, n = this.asDev.device === "phone" ? 1 : Math.max(1, Math.min(+src.max_columns || 4, Math.floor((w + 32) / 292), secs.reduce((x, s) => x + (+s.column_span || 1), 0)));
    box.style.gridTemplateColumns = `repeat(${n},minmax(0,1fr))`; box.style.maxWidth = n * 500 + (n - 1) * 32 + "px"; box.innerHTML = "";
    secs.forEach((s) => { const span = Math.min(+s.column_span || 1, n), el = document.createElement("section"), g = document.createElement("div"); el.style.cssText = `grid-column:span ${span};min-width:0`; g.className = "dgrid"; g.style.setProperty("--span", span); el.appendChild(g); box.appendChild(el);
      asList(s.cards).forEach((c) => { if (isPopupCard(c)) return; const d = document.createElement("div"); d.className = "cell"; d.dataset.g = "1"; d._conf = c; d.append(this._el(c)); d.insertAdjacentHTML("beforeend", `<div class="shd" style="cursor:default"></div>`); g.appendChild(d); }); });
    this._sizes(); clearTimeout(this._s2); this._s2 = setTimeout(() => this._sizes(), 700);
  }
  _blkClean() { if (this._blk && this._blk.size > 40) this._blk.clear(); }
  _mark() {
    if (this.auto) { this.A.mark(); return; }
    this.dz.querySelectorAll(".sel").forEach((x) => x.classList.remove("sel")); const s = this.sel; if (!s) return;
    const el = s.p ? this.dz.querySelector(`.cell[data-p="${s.p}"]`) : s.s !== undefined ? this.dz.querySelector(`.dsec[data-s="${s.s}"]`) : null;
    if (el) { el.classList.add("sel"); this._size(el); }
  }

  // ---- Feld
  _panel() {
    this._freeMain(); const s = this.sel, slot = this._$(".dps"), old = slot.querySelector(".dp"), y = old && this._pk === JSON.stringify([s, this.sub]) ? old.scrollTop : 0;
    this._pk = JSON.stringify([s, this.sub]);
    let h = ""; try { h = !s ? "" : s.page && !this.auto ? this._pPage() : s.s !== undefined ? this._pSec(s.s) : s.add !== undefined ? this._pAdd() : this.sub ? this._pSub() : this.auto ? this.A.panel() : this._pCard(s.p); } catch (e) { console.error(LOG, e); h = `<div class="nt">Fehler: ${esc(e.message)}</div>`; }
    this._$(".dbody").classList.toggle("has", !!h); slot.innerHTML = h ? `<aside class="dp" aria-label="Einstellungen">${h}</aside>` : "";
    const p = slot.querySelector(".dp"); if (p) { p.scrollTop = y; this._mountExtras(p); }
  }
  _head(t, sub, back) { return `<header>${back ? `<button data-d="back" aria-label="Zurück" style="margin:-6px 0 -6px -10px"><ha-icon icon="mdi:arrow-left"></ha-icon></button>` : ""}<div><b>${esc(t)}</b><small>${esc(sub)}</small></div><button data-d="close" aria-label="Feld schließen"><ha-icon icon="mdi:close"></ha-icon></button></header>`; }
  _b(d, icon, t, x = "") { return `<button class="db" data-d="${d}" ${x}><ha-icon icon="mdi:${icon}"></ha-icon>${t}</button>`; }
  _sg(d, l, o, cur) { return o.length > 1 ? `<div><span class="l">${l}</span><div class="sg" role="group" aria-label="${l}">${o.map(([v, t]) => `<button data-d="${d}" data-v="${v}" aria-pressed="${String(v) === String(cur)}">${t}</button>`).join("")}</div></div>` : ""; }
  _tg(k, l, on) { return `<button class="tg" role="switch" aria-checked="${!!on}" data-d="flag" data-k="${k}">${l}<i></i></button>`; }
  _in(k, l, v, t = "text", ph = "") { return `<div><label class="l" for="d-${k}">${l}</label><input id="d-${k}" data-k="${k}" type="${t}" value="${esc(v ?? "")}" placeholder="${esc(ph)}"></div>`; }

  _place(p) {
    const grp = p.split("/").length > 2;
    return `<div><span class="l">Platz${grp ? " in der Gruppe" : ""}</span><div class="rw">${this._b("mv", "arrow-up", "Früher", 'data-n="-1"')}${this._b("mv", "arrow-down", "Später", 'data-n="1"')}${this._b("dup", "content-duplicate", "Duplizieren")}${this._b("cpy", "content-copy", "Kopieren nach …")}${this._b("del", "delete-outline", "Entfernen")}</div></div>`;
  }
  _sizeForm(p, c) {
    if (!this.inGrid(p)) return p.split("/").length > 2 ? "" : `<div class="nt">Größen gibt es auf Seiten mit Raster (oben „In Raster umwandeln“).</div>`;
    const cell = this.dz.querySelector(`.cell[data-p="${p}"]`); return this._sizeCtl(c, cell && cell.querySelector(":scope>hui-card"), c.grid_options);
  }
  _sizeCtl(c, el, own) {
    const o = this.opts(c, el), lo = o.min_columns || 1, hi = o.max_columns || 12;
    const W = [[3, "klein"], [4, "Drittel"], [6, "halb"], [9, "breit"], [12, "ganz"]].filter(([v]) => v >= lo && v <= hi && (v !== 9 || o.columns === 9));
    const H = [["auto", "auto"], [1, "1"], [2, "2"], [3, "3"], [4, "4"], [5, "5"], [6, "6"]].filter(([v]) => v === "auto" ? !o.min_rows || o.rows === "auto" || (c.grid_options || {}).rows : v >= (o.min_rows || 1) && v <= (o.max_rows || 6));
    return this._sg("w", "Breite", W, o.columns === "full" ? 12 : o.columns) + this._sg("h", "Höhe in Zeilen", H, o.rows)
      + (W.length === 2 && lo >= 6 ? `<div class="nt">Schmaler als die Hälfte lässt Home Assistant diese Karte${c.type === "tile" && !c.vertical ? " nur mit „Symbol über dem Text“" : " nicht"} zu.</div>` : "")
      + (own ? this._b("sizeauto", "restore", "Größe auf Standard") : "");
  }
  _tap(c) {
    const t = c.tap_action || {}, dash = absPath(this.cfg, ""), inside = (x) => String(x || "").startsWith(dash) ? String(x).slice(dash.length) : null;
    if (c.type === "heading" && !c.tap_action && !c.icon) return "";
    const cur = !t.action ? "" : t.action === "none" ? "none" : t.action === "navigate" ? "nav" : "own", paths = this._paths(), here = t.action === "navigate" ? inside(t.navigation_path) : null;
    return `<div><label class="l" for="d-tap">Beim Antippen</label><select id="d-tap" data-k="tap">${[["", "Standard"], ["none", "nichts"], ["nav", "Seite öffnen"], ...(cur === "own" ? [["own", "eigene Aktion"]] : [])].map(([v, l]) => `<option value="${v}" ${v === cur ? "selected" : ""}>${l}</option>`).join("")}</select></div>`
      + (cur === "nav" ? `<div><label class="l" for="d-nav">Seite</label><select id="d-nav" data-k="nav">${here !== null && paths.some((x) => x[0] === here) ? "" : `<option value="" selected>${esc(t.navigation_path || "(wählen)")}</option>`}${paths.map(([v, l]) => `<option value="${esc(v)}" ${v === here ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></div>` : "");
  }
  _paths() {
    const { floors } = buildLayout(this.cfg, this.ed._hass), out = this.pages.map((p) => [p.view.path, p.view.title || p.view.path]);
    floors.forEach((f) => { out.push([f.path, f.name]); f.areas.forEach((a) => out.push([a.path, `${f.name}: ${a.name}`])); });
    asList(this.cfg.pages).forEach((pg) => out.push([pg.path || slug(pg.title), pg.title]));
    const seen = new Set(); return out.filter(([p]) => p && !seen.has(p) && seen.add(p));
  }
  _pCard(p) {
    const raw = this.get(p); if (!raw) return ""; const c = { ...this.effOf(raw), ...(raw.cards ? { cards: raw.cards } : {}) }, all = this.dev === "all", only = this._onlyForm(raw.hc_only) + (!all && (raw.hc_device || {})[this.dev] ? this._b("devreset", "restore", "Wieder wie auf allen Geräten") : ""); const inG = p.split("/").length > 2, up = inG ? this._b("up", "arrow-left", "Zurück zur Gruppe") : "";
    if (this.isGroup(c)) return this._head(this.label(c), `${c.cards.length} ${c.cards.length === 1 ? "Karte" : "Karten"}, ${GROUP_TYPES[c.type]}`) + up
      + (this.open === p ? `<div class="nt">Die Gruppe ist offen. Tippe eine Karte darin an, zieh sie heraus oder zieh andere hinein.</div>${this._b("gclose", "check", "Gruppe schließen")}${this._b("addin", "plus", "Karte in die Gruppe")}`
        : `<button class="db pri" data-d="gopen">Gruppe öffnen</button><div class="nt">Geschlossen verschiebst und kopierst du alle Karten zusammen.</div>`)
      + this._sg("gtype", "Anordnung", Object.entries(GROUP_TYPES), c.type) + (c.type === "grid" ? this._sg("gcols", "Spalten", [1, 2, 3, 4].map((x) => [x, x]), c.columns || 3) : "")
      + only + this._sizeForm(p, c) + this._place(p) + (all ? this._b("gdis", "ungroup", "Gruppe auflösen") : "");
    if (c.type === BLOCK_CARD) return this._head(this.label(c), "Automatischer Baustein") + up + (inG ? `<div class="nt">Regel ändern: Zieh den Baustein zuerst aus der Gruppe heraus.</div>`
      : `${this.R.html()}<details open><summary>Kartenart, Darstellung und Treffer</summary><div class="hideNav ${this.R.old ? "showold" : ""}" data-main="hcard"></div></details>`) + only + this._place(p);
    const st = String(c.type || ""), pop = isPopupCard(c), nk = c.type === "heading" ? "heading" : ["entities", "glance", "markdown", "history-graph", "calendar", "todo-list", "statistics-graph"].includes(st) ? "title" : "name";
    const named = ["tile", "button", "gauge", "sensor", "heading", "entities", "glance", "history-graph", "light", "thermostat", "humidifier", "weather-forecast", "todo-list", "statistics-graph", "custom:bubble-card"].includes(st) || nk in c;
    const fn = (this.ed._hass.states[c.entity] || { attributes: {} }).attributes.friendly_name || "";
    return this._head(this.label(c), cardName(st) + (c.entity ? " · " + c.entity : "")) + up
      + (typeof c.entity === "string" || ["tile", "gauge", "sensor", "button"].includes(st) ? `<div><span class="l">Gerät</span><button class="db" style="width:100%" data-d="ent"><ha-icon icon="mdi:swap-horizontal"></ha-icon>${esc(fn || c.entity || "wählen")}</button></div>` : "")
      + only + this._sizeForm(p, c)
      + (st === "tile" ? `<div><span class="l">Farbe</span><div class="cw">${TILE_COLORS.map(([v, l]) => `<button data-d="color" data-v="${v}" aria-pressed="${(c.color || "") === v}" aria-label="${l}" title="${l}"><i style="background:${v === "primary" ? "#009ac7" : v ? `var(--${v}-color)` : "conic-gradient(#f5a300 50%,#78868e 0)"}"></i></button>`).join("")}</div></div>` : "")
      + (named ? this._in("name:" + nk, nk === "name" ? "Name" : "Überschrift", c[nk], "text", nk === "name" ? fn : "") : "")
      + (["tile", "button", "heading", "sensor", "custom:bubble-card"].includes(st) || "icon" in c ? `<div><span class="l">Symbol</span><div data-icon></div></div>` : "")
      + (st === "gauge" ? this._in("num:min", "Von", c.min, "number", "0") + this._in("num:max", "Bis", c.max, "number", "100") : "")
      + (st === "tile" ? this._tg("!hide_state", "Zustand anzeigen", !c.hide_state) + this._tg("vertical", "Symbol über dem Text", c.vertical) : "")
      + (st === "button" ? this._tg("~show_name", "Name anzeigen", c.show_name !== false) + this._tg("~show_icon", "Symbol anzeigen", c.show_icon !== false) + this._tg("show_state", "Zustand anzeigen", c.show_state) : "")
      + (pop ? "" : this._tap(c)) + this._place(p)
      + `<details data-det="ha"><summary>Alle Einstellungen dieser Karte</summary><div data-ha></div></details>`
      + (all && !inG && (typeof c.entity === "string" || Array.isArray(c.entities)) ? `<details><summary>Automatisch machen</summary><div class="nt" style="margin-bottom:10px">Diese Karte, genau so eingestellt, für alle Geräte verwenden, die zu einer Regel passen. Neue Geräte kommen dann von selbst dazu.</div>${this._b("auto", "auto-fix", "Automatisch machen")}</details>` : "")
      + (!all ? "" : `<details><summary>Als Text bearbeiten</summary><textarea id="d-json" aria-label="Karte als Text" spellcheck="false">${esc(JSON.stringify(raw, null, 2))}</textarea><div class="rw" style="margin-top:8px">${this._b("json", "check", "Übernehmen")}</div><div class="nt" id="d-jerr">Format: JSON</div></details>`);
  }
  _pSec(i) {
    const s = this.conts[i], v = this.view; if (!s) return "";
    return this._head(`Abschnitt ${i + 1}`, `${asList(s.cards).length} Karten`) + (s.title !== undefined ? this._in("sectitle", "Titel", s.title) : "")
      + (asList(s.cards).some((c) => c.type === "heading") ? "" : this._b("sechead", "format-title", "Überschrift einfügen"))
      + this._onlyForm(s.hc_only) + this._sg("span", "Breite in Spalten", [...Array(Math.min(4, +v.max_columns || 4))].map((_, x) => [x + 1, x + 1]), +s.column_span || 1)
      + `<div><span class="l">Platz</span><div class="rw">${this._b("smv", "arrow-left", "Nach vorne", 'data-n="-1"')}${this._b("smv", "arrow-right", "Nach hinten", 'data-n="1"')}${this._b("sdup", "content-duplicate", "Duplizieren")}${this._b("sdel", "delete-outline", "Entfernen")}</div></div>`;
  }
  _pPage() {
    const { key, view: v } = this.page;
    if (v.link) return this._head(v.title || v.path, "Verknüpfte Seite") + `<div data-main="hpage"></div>`;
    return this._head("Seite einstellen", "Feste Seite") + this._in("page:title", "Titel", v.title) + this._in("page:path", "Pfad", v.path) + `<div><span class="l">Symbol</span><div data-icon="page"></div></div>`
      + this._tg("page:subview", "Unterseite (kein Tab, nur über Knopf)", v.subview) + this._sg("pos", "Position", [["views_before", "vor den Etagen"], ["views_after", "nach den Etagen"]], key)
      + `<div class="rw">${this._b("pmv", "arrow-up", "Weiter nach vorne", 'data-n="-1"')}${this._b("pmv", "arrow-down", "Weiter nach hinten", 'data-n="1"')}</div>`
      + (Array.isArray(v.sections) ? this._sg("mc", "Spalten auf breitem Bildschirm", [1, 2, 3, 4].map((x) => [x, x]), +v.max_columns || 4) : "")
      + `<div class="rw">${this._b("pdup", "content-duplicate", "Seite duplizieren")}${this._b("pdel", "delete-outline", "Seite entfernen")}</div>`
      + (v.badges || v.header ? `<div class="nt">Abzeichen und Kopfbereich dieser Seite bleiben erhalten, werden hier aber nicht gezeigt.</div>` : "");
  }
  _pAdd() {
    if (this.sub) return this._pSub();
    return this._head("Karte hinzufügen", this.view.title || "") + `<div class="pk">${NEW_CARDS.filter(([k]) => !this.auto || !["group", "block"].includes(k)).map(([k, l, s, i]) => `<button data-d="new" data-v="${k}"><ha-icon icon="${i}"></ha-icon><span>${l}${s ? `<small>${s}</small>` : ""}</span></button>`).join("")}</div>
      <div class="rw">${this._b("sub", "content-copy", "Karte aus einem Dashboard …", 'data-v="dash"')}${this._b("sub", "dots-horizontal", "Andere Kartenart …", 'data-v="other"')}</div>`;
  }
  _pSub() {
    if (this.sub.startsWith("rl|")) return this.R.pick();
    const k = this.sub, srch = (l) => `<div><label class="l" for="d-q">${l}</label><input id="d-q" value="${esc(this.q)}" placeholder="Teilwörter" autocomplete="off"></div>`;
    if (k === "copy") return this._head("Kopieren nach …", this.auto ? this.A.label(this.A.cell(this.sel.k)) : this.label(this.get(this.sel.p)), 1) + `<div class="nt">Die Kopie ist eine feste Karte nur auf der gewählten Seite.</div><div class="pk">${this.pages.filter((p) => !p.view.link).map((p) => `<button data-d="cpto" data-path="${esc(p.view.path)}"><ha-icon icon="${esc(p.view.icon || "mdi:view-dashboard-outline")}"></ha-icon><span>${esc(p.view.title || p.view.path)}</span></button>`).join("")}${this.autos().map((a) => `<button data-d="cpto" data-path="${esc(a.path)}"><ha-icon icon="${esc(a.icon || "mdi:floor-plan")}"></ha-icon><span>${esc(a.title)}<small>${a.gen === "room" ? "Raum, " + esc(a.floor.name) : a.gen === "page" ? "Regelseite" : "Etage"}</small></span></button>`).join("")}</div>`;
    if (k === "ent" || k.startsWith("newent:")) return this._head("Gerät wählen", "", 1) + srch("Name, Raum oder ID suchen") + `<div class="pk" data-list="ent">${this._entList()}</div>`;
    if (k === "other") return this._head("Andere Kartenart", "", 1) + srch("Suchen") + `<div class="pk" data-list="other">${this._otherList()}</div>`;
    if (k === "dash") return this._head("Karte aus einem Dashboard", "", 1) + `<div><label class="l" for="d-ds">Dashboard</label><select id="d-ds"></select></div>` + srch("Seite, Kartentyp oder Gerät") + `<div class="pk" data-list="dash"><div class="nt">Lädt …</div></div>`;
    return "";
  }
  _match(t) { const x = lower(t); return lower(this.q).split(/\s+/).filter(Boolean).every((w) => x.includes(w)); }
  _entList() {
    const nd = this.tool === "templates" && this.X.t && this.cfg.templates[this.X.t] ? (this.X.examples(this.X.t)[0] || {}).domain : "", near = nd ? (x) => +x.id.startsWith(nd + ".") : null;
    const h = this.ed._hass, dom = this.sub === "newent:gauge" || this.sub === "newent:sensor" ? ["sensor", "number", "input_number"] : this.sub === "newent:toggle" ? ["switch", "light", "input_boolean", "fan", "automation", "cover", "climate"] : null;
    const l = Object.values(h.states).filter((s) => !dom || dom.includes(s.entity_id.split(".")[0])).map((s) => {
      const e = (h.entities || {})[s.entity_id] || {}, a = (h.areas || {})[e.area_id || ((h.devices || {})[e.device_id] || {}).area_id]; return { id: s.entity_id, n: s.attributes.friendly_name || s.entity_id, a: a ? a.name : "" };
    }).filter((x) => this._match(`${x.n} ${x.a} ${x.id}`)).sort((a, b) => (near ? near(b) - near(a) : 0) || a.n.localeCompare(b.n, "de"));
    return l.slice(0, 40).map((x) => `<button data-d="pickent" data-v="${esc(x.id)}"><span>${esc(x.n)}<small>${esc([x.a, x.id].filter(Boolean).join(" · "))}</small></span></button>`).join("") + (l.length > 40 ? `<div class="nt">… und ${l.length - 40} weitere. Weiter eintippen.</div>` : l.length ? "" : `<div class="nt">Nichts gefunden.</div>`);
  }
  _otherList() {
    const l = [...asList(window.customCards).filter((c) => c && c.type).map((c) => ["custom:" + c.type, c.name || c.type, "eigene Karte"]), ...CORE_CARDS.map((t) => [t, cardName(t), "Home Assistant · " + t])].filter((x) => this._match(x.join(" ")));
    return l.map(([t, n, s]) => `<button data-d="other" data-v="${esc(t)}"><span>${esc(n)}<small>${esc(s)}</small></span></button>`).join("") || `<div class="nt">Nichts gefunden.</div>`;
  }
  async _dashList(url) {
    const p = this._$(".dp"), sel = p.querySelector("#d-ds"), ds = await this.ed._loadDashboards();
    const load = async (u) => {
      const conf = await this.ed._loadDashConfig(u || null), out = [];
      const walk = (n, v) => { if (Array.isArray(n)) n.forEach((x) => walk(x, v)); else if (n && typeof n === "object") { if (n.type && !n.sections) out.push({ v, c: n }); walk(n.cards, v); } };
      asList(conf && conf.views).forEach((v) => { asList(v.sections).forEach((x) => walk(x.cards, v.title || v.path)); walk(v.cards, v.title || v.path); });
      this._du = u; this._dc = out; return out.length;
    };
    if (url !== undefined) { if (url !== this._du) await load(url); }
    else if (!this._dc || !this._dc.length) for (const d of ds) if (await load(d.url_path ?? "")) break; // erstes Dashboard, das Karten hat
    url = this._du;
    if (!sel.isConnected) return;
    sel.innerHTML = ds.map((d) => `<option value="${esc(d.url_path ?? "")}" ${(d.url_path ?? "") === (url ?? "") ? "selected" : ""}>${esc(d.title)}</option>`).join("");
    p.querySelector("[data-list=dash]").innerHTML = this._dc.map((x, i) => [x, i]).filter(([x]) => this._match(`${x.v} ${x.c.type} ${x.c.entity || ""} ${this.ed._cardLabel(x.c)}`)).slice(0, 60)
      .map(([x, i]) => `<button data-d="use" data-v="${i}"><span>${esc(this.label(x.c))}<small>${esc(cardName(x.c.type))} · Seite ${esc(x.v)}</small></span></button>`).join("") || `<div class="nt">Keine Karten gefunden.</div>`;
  }

  // ---- Bausteine aus HA und aus dem Editor-Tab einsetzen (nicht nachbauen)
  _mountExtras(p) {
    if (this.auto) this.A.mount(p);
    const m = !this.auto && p.querySelector("[data-main]");
    if (m) {
      const { key, v } = this.page, ed = this.ed;
      ed._sel = m.dataset.main === "hpage" ? { kind: "hpage", key, v } : { kind: "hcard", key, v, sec: +this.sel.p.split("/")[0], c: +this.sel.p.split("/")[1] };
      m.append(ed._root.querySelector("#main"), ed._root.querySelector("#prev")); this._mainIn = true; ed._renderMain(); if (m.dataset.main !== "hpage") ed._renderPreview();
    }
    const ic = !this.auto && p.querySelector("[data-icon]"); if (ic) this._iconPicker(ic);
    if (this.sub === "dash") this._dashList();
    const q = p.querySelector("#d-q"); if (q && !this.ed._hass.kioskMode && matchMedia("(pointer:fine)").matches) q.focus();
    const d = !this.auto && p.querySelector("[data-det=ha]"); if (d) d.addEventListener("toggle", () => { if (d.open && !d._on) { d._on = true; this._haEditor(d.querySelector("[data-ha]"), this.sel.p); } });
  }
  _freeMain() { if (!this._mainIn) return; this._mainIn = false; const w = this.ed._root.querySelector(":scope>.wrap"), m = this.dz.querySelector("#main"), pv = this.dz.querySelector("#prev"); if (w && m) w.append(m, pv); }
  _iconPicker(box) {
    const page = box.dataset.icon === "page", get = () => (page ? this.view : this.get(this.sel.p));
    this._picker(box, page ? this.view.icon : this.effOf(get()).icon, (v) => { const ref = page ? get() : this.work(get()); if (v) ref.icon = v; else delete ref.icon; this.changed("icon", false); if (page) this._tabs(); });
  }
  _picker(box, cur, put) {
    if (!customElements.get("ha-icon-picker")) { box.innerHTML = `<input value="${esc(cur || "")}" placeholder="mdi:home" aria-label="Symbol">`; box.firstChild.addEventListener("change", (e) => put(e.target.value.trim())); return; }
    const p = document.createElement("ha-icon-picker"); p.hass = this.ed._hass; p.value = cur || ""; p.addEventListener("value-changed", (e) => { e.stopPropagation(); p.value = e.detail.value; put(e.detail.value); }); box.replaceChildren(p);
  }
  _haEditor(box, p) {
    let cur = this.get(p);
    this._haMount(box, this.effOf(cur), (conf) => {
      const at = this.find(cur); if (!at) return;
      if (this.dev !== "all") { this._w = null; this.putDev(cur, this.dev, clone(conf)); this.changed("ha", false); return; }
      const [l, i] = this.split(at), was = cur; cur = { ...clone(conf), ...Object.fromEntries(Object.entries(was).filter(([k]) => isOwnKey(k))) }; this.clearDev(cur, Object.keys(conf).filter((k) => JSON.stringify(conf[k]) !== JSON.stringify(was[k]))); this.list(l)[i] = cur; this.changed("ha", false);
    });
  }
  async _haMount(box, ref, put) {
    box.innerHTML = `<div class="nt">Editor lädt …</div>`;
    if (!customElements.get("hui-card-element-editor")) await this.ed._loadHaEditors();
    if (!box.isConnected) return;
    if (!customElements.get("hui-card-element-editor")) { box.innerHTML = `<div class="nt">Der Editor von Home Assistant ist hier nicht verfügbar. ${this.auto ? "" : "Nutze „Als Text bearbeiten“."}</div>`; return; }
    const ed = document.createElement("hui-card-element-editor"), t0 = Date.now(); let first = true;
    ed.hass = this.ed._hass; ed.lovelace = { config: { views: [] }, editMode: true }; ed.value = clone(ref);
    ed.addEventListener("config-changed", (e) => {
      e.stopPropagation(); const conf = e.detail && e.detail.config, tidy = first && Date.now() - t0 < 1500; first = false;
      if (tidy || !conf || !conf.type) return; // HA räumt die Karte beim Öffnen auf – das ist keine Änderung des Benutzers
      put(conf);
    });
    box.replaceChildren(ed);
  }

  // ---- Bedienung
  _select(p, keepSub) {
    const parts = p.split("/"); // geschlossene Gruppe: die äußerste gilt
    for (let n = 2; n < parts.length; n++) { const g = parts.slice(0, n).join("/"); if (!(this.open === g || this.open.startsWith(g + "/"))) { p = g; break; } }
    const was = this.open; if (this.open && p !== this.open && !p.startsWith(this.open + "/")) this.open = p.split("/").length > 2 ? this.split(p)[0] : "";
    this.sel = { p }; if (!keepSub) this.sub = null; this.q = ""; if (was !== this.open) this._stage(); this._mark(); this._panel();
    this._show();
  }
  _show() { const el = this.dz.querySelector(".cell.sel"); if (el) el.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
  _close() { this.sel = null; this.sub = null; const o = this.open; this.open = ""; if (o) this._stage(); this._mark(); this._panel(); }
  _go(path) { this.path = path; this.sel = null; this.sub = null; this.open = ""; this.ask = false; this.A.scope = "only"; this.render(); }
  insert(l, i, c) { const a = this.list(l); a.splice(i, 0, c); this.sub = null; this.q = ""; this.sel = { p: this.find(c) }; if (this.commit()) { if (l.includes("/")) this.open = l; this._stage(); this._select(this.find(c)); } }
  addNew(c) { if (this.auto) { this.A.addExtra(this.sel.add, c); return; } this.insert(this.sel.add, this.list(this.sel.add).length, c); }
  async stub(type) {
    let c = { type }; try { const h = await window.loadCardHelpers(); let el = null; try { el = await h.createCardElement({ type }); } catch (e) { /* Karte braucht mehr Angaben */ }
      const tag = type.startsWith("custom:") ? type.slice(7) : `hui-${type}-card`;
      await Promise.race([customElements.whenDefined(tag), new Promise((r) => setTimeout(r, 2500))]); // HA lädt seltene Karten erst bei Bedarf
      const cls = customElements.get(tag) || (el && el.constructor), ids = Object.keys(this.ed._hass.states);
      if (cls && cls.getStubConfig) c = { type, ...(await cls.getStubConfig(this.ed._hass, ids, ids)) }; } catch (e) { console.warn(LOG, "Beispiel für", type, "nicht verfügbar", e); }
    return c.type === type ? c : { ...c, type };
  }
  leave(path) {
    const url = absPath(this.cfg, path || ""); this.stop();
    if (`${location.pathname}` !== url) { history.pushState(null, "", url); window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } })); } else history.replaceState(null, "", url);
  }
  _newRule() {
    const path = this.newPath("neue-regelseite"); this.cfg.pages.push({ title: "Neue Regelseite", path, blocks: [{ name: "Batterien", card: "tile", any: [{ domain: "sensor", device_class: "battery" }] }] });
    this.commit(); this._go(path); this.sel = { page: 1 }; this.toast("Regelseite angelegt, als Beispiel mit allen Batterien. Titel und Regel kannst du jetzt ändern.");
  }
  newPath(base) { const have = new Set(this._paths().map((x) => x[0])); let p = base, n = 2; while (have.has(p)) p = `${base}-${n++}`; return p; }

  async _click(e) {
    if (this.tool === "labels") { const x = e.target.closest("[data-l]"); if (x) { this.L.click(x); return; } }
    const t = e.target.closest("[data-d],.shd"); if (!t || this._eat) return;
    if (["templates", "floors"].includes(this.tool) && t.dataset.d && this.X.click(t.dataset)) return;
    if (!this.tool && t.dataset.d && /^rl/.test(t.dataset.d)) { this.R.click(t.dataset); return; }
    if (this.tool === "labels") { const k = t.dataset.d; if (k === "undo") { this.L.undo(); return; } if (["quit", "tback", "gear", "save"].includes(k) && this.L.count) { this.toast("Erst die Labels in Home Assistant speichern oder verwerfen."); return; } }
    if (t.classList.contains("shd") && t.parentElement.dataset.k) { this.A.select(t.parentElement.dataset.k); return; }
    if (t.classList.contains("shd")) { const p = t.parentElement.dataset.p; if (p) this._select(p); return; }
    const d = t.dataset, s = this.sel || {}; if (this.auto && this.A.click(t, d)) return;
    this._w = null; const raw = s.p ? this.get(s.p) : null, c = this.work(raw), v = this.view;
    const setGrid = (k, x) => { c.grid_options = { ...(c.grid_options || {}), [k]: x }; this.changed(); };
    switch (d.d) {
      case "quit": if (this.ed._dirty) { this.ask = true; this._tabs(); this._$(".dstrip").scrollIntoView({ block: "center" }); } else this.leave(this.real); break;
      case "quit2": this.ed._cfg = clone(this.ed._norm); this.ed._dirty = false; this.hist = []; this.fut = []; this.ask = false; this._locate(); this.leave(this.real); break;
      case "stay": this.ask = false; this._tabs(); break;
      case "undo": this._step(this.hist, this.fut); break;
      case "redo": this._step(this.fut, this.hist); break;
      case "save": if (this.ed._dirty) { t.disabled = true; t.textContent = "Speichere …"; this.ed._saveTo = absPath(this.cfg, this.real); await this.ed._save(); } else this.leave(this.real); break;
      case "linkgo": if (this.ed._dirty) { this.toast("Erst hier speichern, sonst gehen deine Änderungen verloren."); break; } location.assign(`/${v.link.dashboard || "lovelace"}/${v.link.path}?edit=1`); break; // voll laden: nur dann öffnet HA gleich den Bearbeiten-Modus
      case "devfor": this.dev = d.v; if (d.v !== "all" && VIEW_AS[this.as][1] !== d.v) this.as = d.v === "phone" ? (deviceInfo().system === "android" ? "aph" : "iphone") : deviceInfo().system === "android" ? "atab" : "ipad"; this.render(); break;
      case "gear": this.X.reset(); this.sel = null; this.sub = null; this.tool = this.tool ? null : "menu"; this.render(); scrollTo(0, 0); break;
      case "tool": this.X.reset(); this.tool = d.v; this.render(); scrollTo(0, 0); break;
      case "tback": this.tool = this.tool === "menu" ? null : "menu"; this.render(); scrollTo(0, 0); break;
      case "topen": this.tool = null; this._go(d.path); scrollTo(0, 0); break;
      case "tnew": this.tool = null; if (d.v === "page") this._newRule(); else { this.auto = null; await this._click({ target: { closest: () => ({ dataset: { d: "newpage" }, classList: { contains: () => false } }) } }); } break;
      case "tmv": { const l = this.cfg[d.key], i = +d.i, j = i + +d.n; if (j < 0 || j >= l.length) break; [l[i], l[j]] = [l[j], l[i]]; this.commit(); this.render(); break; }
      case "tside": { const l = this.cfg[d.key], i = +d.i; if (d.key === "pages") { const pg = l[i]; if (pg.position === "end") delete pg.position; else pg.position = "end"; } else { const [x] = l.splice(i, 1), to = d.key === "views_before" ? "views_after" : "views_before"; this.cfg[to] = asList(this.cfg[to]); if (to === "views_before") this.cfg[to].push(x); else this.cfg[to].unshift(x); } this.commit(); this.render(); break; }
      case "restore": this.ed._undo(); this.tool = "menu"; this._locate(); this.render(); break;
      case "classic": this.tool = null; this.ed._sel = this.auto ? (this.A.room ? { kind: "room", side: "left", i: 0 } : { kind: "floors" }) : !this.page ? { kind: "hand" } : { kind: "hpage", key: this.page.key, v: this.page.v }; this.stop(); break;
      case "tab": this._go(d.path); break;
      case "kind": {
        const was = this.auto, l = d.v === "fixed" ? this.pages.map((p) => p.view) : this.autos(d.v); if ((was ? was.gen : "fixed") === d.v) break;
        if (!l.length && d.v === "page") { this._newRule(); break; }
        if (!l.length) { this.toast(d.v === "fixed" ? "Noch keine eigene Seite vorhanden." : "Dafür gibt es keine automatische Seite."); break; }
        this._last = { ...(this._last || {}), [was ? was.gen : "fixed"]: this.path }; const near = was && was.floor && l.find((a) => a.floor && a.floor.floor_id === was.floor.floor_id); // Etage ↔ Raum: in der Nähe bleiben
        this._go((l.find((a) => a.path === this._last[d.v] && (!near || a.floor.floor_id === was.floor.floor_id)) || near || l[0]).path); break;
      }
      case "page": this.sel = { page: 1 }; this.sub = null; this._mark(); this._panel(); break;
      case "close": this._close(); break;
      case "back": this.sub = null; this.q = ""; this._panel(); break;
      case "newpage": if (this.auto && this.auto.gen === "page") { this._newRule(); break; } { const path = this.newPath("neue-seite"); this.cfg.views_after = [...asList(this.cfg.views_after), { title: "Neue Seite", path, type: "sections", max_columns: 2, sections: [{ type: "grid", cards: [] }] }]; this.commit(); this._go(path); this.sel = { page: 1 }; this._panel(); break; }
      case "tosec": { const cards = asList(v.cards); delete v.cards; v.type = "sections"; const n = Math.min(3, Math.max(1, cards.length)); v.max_columns = n; v.sections = [...Array(n)].map((_, i) => ({ type: "grid", cards: cards.filter((_, j) => j % n === i) })); this.commit(); this.sel = null; this.render(); this.toast("Umgewandelt. Jetzt lassen sich auch Größen einstellen."); break; }
      // Abschnitte
      case "sec": this.sel = { s: +d.s }; this.sub = null; this.open && ((this.open = ""), this._stage()); this._mark(); this._panel(); break;
      case "secadd": v.sections.push({ type: "grid", cards: [] }); this.sel = { s: v.sections.length - 1 }; this.changed(); break;
      case "sechead": asList(this.conts[s.s].cards); this.insert(String(s.s), 0, { type: "heading", heading: "Überschrift" }); break;
      case "span": if (+d.v === 1) delete v.sections[s.s].column_span; else v.sections[s.s].column_span = +d.v; this.changed(); break;
      case "smv": { const j = s.s + +d.n; if (j < 0 || j >= v.sections.length) break; [v.sections[s.s], v.sections[j]] = [v.sections[j], v.sections[s.s]]; this.sel = { s: j }; this.changed(); break; }
      case "sdup": v.sections.splice(s.s + 1, 0, clone(v.sections[s.s])); this.sel = { s: s.s + 1 }; this.changed(); this.toast("Abschnitt mit allen Karten dupliziert."); break;
      case "sdel": v.sections.splice(s.s, 1); this.sel = null; this.changed(); this.toast("Abschnitt entfernt. Mit dem Pfeil oben machst du das rückgängig."); break;
      // Seite
      case "pos": { const { key, v: i } = this.page; if (key === d.v) break; const [x] = this.cfg[key].splice(i, 1); this.cfg[d.v] = asList(this.cfg[d.v]); if (d.v === "views_before") this.cfg[d.v].push(x); else this.cfg[d.v].unshift(x); this.commit(); this.render(); break; }
      case "pmv": { const { key, v: i } = this.page, a = this.cfg[key], j = i + +d.n; if (j < 0 || j >= a.length) break; [a[i], a[j]] = [a[j], a[i]]; this.commit(); this.render(); break; }
      case "mc": v.max_columns = +d.v; this.changed(); break;
      case "pdup": { const { key, v: i } = this.page, n = clone(v); n.title = `${v.title || v.path} (Kopie)`; n.path = this.newPath(`${v.path}-kopie`); this.cfg[key].splice(i + 1, 0, n); this.commit(); this._go(n.path); this.sel = { page: 1 }; this._panel(); this.toast("Seite dupliziert, mit eigenem Pfad."); break; }
      case "pdel": { if (this.pages.length < 2) { this.toast("Die letzte feste Seite bleibt, sie ist die Startseite."); break; } const { key, v: i } = this.page; this.cfg[key].splice(i, 1); this.commit(); this._go(this.pages[0].view.path); this.toast("Seite entfernt. Mit dem Pfeil oben machst du das rückgängig."); break; }
      // Karten
      case "w": setGrid("columns", +d.v === 12 && c.grid_options && c.grid_options.columns === "full" ? "full" : +d.v); break;
      case "h": setGrid("rows", d.v === "auto" ? "auto" : +d.v); break;
      case "sizeauto": delete c.grid_options; this.changed(); break;
      case "color": if (d.v) c.color = d.v; else delete c.color; this.changed(); break;
      case "flag": this._flag(d.k, c); break;
      case "mv": this._mv(s.p, +d.n); break;
      case "only": { const t0 = s.p ? raw : this.conts[s.s], o = this.nextOnly(t0.hc_only, d.k, d.v); if (o === undefined) break; this._w = null; if (o) t0.hc_only = o; else delete t0.hc_only; this.changed(); break; }
      case "devreset": this._w = null; this.putDev(raw, this.dev, null); this.changed(); break;
      case "dup": { this._w = null; const [l, i] = this.split(s.p); this.insert(l, i + 1, this.copyOf(s.p)); this.toast("Dupliziert. Die Kopie steht direkt daneben."); break; }
      case "del": { this._w = null; const [l, i] = this.split(s.p); this.list(l).splice(i, 1); this.sel = l.includes("/") ? { p: l } : null; this.changed(); this.toast("Entfernt. Mit dem Pfeil oben machst du das rückgängig."); break; }
      case "cpy": this.sub = "copy"; this._panel(); break;
      case "cpto": { const x = this.auto ? this.A.raw(this.A.cell(s.k)) : this.copyOf(s.p); this._go(d.path);
        if (this.auto) { await this._stage(); const l = (this.A.cols || []).flatMap((q) => q.blocks).filter((q) => !q.lock).map((q) => q.b), b = l.find((q) => this.A.seq(q).length) || l[0]; if (!b) { this.toast("Dort gibt es noch keinen Baustein."); break; } this.A.addExtra(b, x); this.toast(`Kopiert. Du bist jetzt auf „${this.auto.title}“.`); break; } if (Array.isArray(this.view.sections) && !this.view.sections.length) this.view.sections.push({ type: "grid", cards: [] }); this.insert("0", this.list("0").length, x); this.toast(`Kopiert. Du bist jetzt auf „${this.view.title || this.path}“.`); break; }
      case "ent": this.sub = "ent"; this._panel(); break;
      case "pickent": if (this.sub === "ent") { c.entity = d.v; this.sub = null; this.q = ""; this.changed(); } else { const k = this.sub.slice(7); this.addNew(k === "toggle" ? { type: "tile", entity: d.v, features: [{ type: "toggle" }], grid_options: { columns: 12, rows: 2 } } : k === "sensor" ? { type: "sensor", entity: d.v, graph: "line" } : { type: k, entity: d.v }); } break;
      case "json": { const er = this._$("#d-jerr"); try { const x = JSON.parse(this._$("#d-json").value); if (!x || !x.type) throw new Error("„type“ fehlt"); const [l, i] = this.split(s.p); this.list(l)[i] = x; this.changed(); this.toast("Übernommen."); } catch (err) { er.textContent = "Fehler: " + err.message; } break; }
      case "auto": { const [l, i] = this.split(s.p); this.list(l)[i] = this.ed._autoBlock(c); this.changed(); this.toast("Automatisch gemacht. Prüf jetzt die Regel und die Treffer."); break; }
      // Gruppen
      case "gsel": this.sel = { p: d.path }; this.sub = null; this._mark(); this._panel(); break;
      case "gopen": this._w = null; this.open = s.p; this._stage(); this._panel(); break;
      case "gclose": this.open = s.p.split("/").length > 2 ? this.split(s.p)[0] : ""; this._stage(); this._panel(); break;
      case "up": this.sel = { p: this.split(s.p)[0] }; this._mark(); this._panel(); break;
      case "gtype": c.type = d.v; if (d.v !== "grid") { delete c.columns; delete c.square; } else c.square = false; this.changed(); break;
      case "gcols": c.columns = +d.v; this.changed(); break;
      case "gdis": { const [l, i] = this.split(s.p), w = this.inGrid(s.p) ? this.opts(c, this.dz.querySelector(`.cell[data-p="${s.p}"]>hui-card`)).columns : 0, n = c.type === "horizontal-stack" ? c.cards.length : c.type === "grid" ? c.columns || 3 : 1;
        const out = c.cards.map((x) => (w && !x.grid_options ? { ...x, grid_options: { columns: Math.max(3, Math.round((w === "full" ? 12 : w) / n)) } } : x)); this.list(l).splice(i, 1, ...out); this.sel = null; this.open = ""; this.changed(); this.toast("Aufgelöst. Die Karten liegen jetzt einzeln auf der Seite."); break; }
      case "addin": this.sel = { add: s.p }; this.sub = null; this._panel(); break;
      // Hinzufügen
      case "add": this.sel = { add: d.l }; this.sub = null; this.q = ""; this._mark(); this._panel(); break;
      case "sub": this.sub = d.v; this.q = ""; this._panel(); break;
      case "new": {
        if (["tile", "toggle", "gauge", "sensor"].includes(d.v)) { this.sub = "newent:" + d.v; this.q = ""; this._panel(); break; }
        this.addNew({ button: { type: "button", name: "Knopf", icon: "mdi:gesture-tap", show_state: false, grid_options: { columns: 6, rows: 1 } }, heading: { type: "heading", heading: "Überschrift" }, clock: { type: "clock", clock_size: "large" },
          group: { type: "vertical-stack", cards: [], ...(this.sel.add.includes("/") ? {} : { grid_options: { columns: 6, rows: "auto" } }) }, block: { type: BLOCK_CARD, block: { name: "Fenster", card: "tile", heading: false, any: [{ domain: "binary_sensor", device_class: "window" }] } } }[d.v]);
        if (d.v === "group") { this.open = this.sel.p; this._stage(); this._panel(); } break;
      }
      case "other": { const l = this.sel.add, x = await this.stub(d.v); if (this.sel && this.sel.add === l) this.addNew(x); break; }
      case "use": this.addNew(clone(this._dc[+d.v].c)); break;
    }
  }
  _flag(k, c) {
    if (k === "page:subview") { this.view.subview = !this.view.subview; this.changed(); return; }
    if (k[0] === "!") { const n = k.slice(1); if (c[n]) delete c[n]; else c[n] = true; }
    else if (k[0] === "~") { const n = k.slice(1); if (c[n] === false) delete c[n]; else c[n] = false; }
    else if (c[k]) delete c[k]; else c[k] = true;
    this.changed();
  }
  _mv(p, n) {
    this._w = null;
    if (this.dev !== "all") { const [l, i] = this.split(p), sq = this.seq(this.contOf(l)), j = sq.findIndex((x) => x.i === i) + n; if (j < 0 || j >= sq.length) return; this.moveDev(l, i, n < 0 ? sq[j].i : (sq[j + 1] || { i: null }).i); this.changed(); return; }
    this.baseOrder(this.split(p)[0]);
    const [l, i] = this.split(p), a = this.list(l), c = a[i], j = i + n;
    if (j >= 0 && j < a.length) { a.splice(i, 1); a.splice(j, 0, c); }
    else { if (l.includes("/")) return; const b = this.conts[+l + n]; if (!b) return; b.cards = asList(b.cards); a.splice(i, 1); if (n > 0) b.cards.unshift(c); else b.cards.push(c); }
    this.sel = { p: this.find(c) }; this.changed();
  }
  _input(e) {
    const t = e.target, k = t.dataset.k, v = t.value; if (this.tool && !(this.tool === "templates" && t.id === "d-q")) { if (this.tool === "labels" && t.tagName !== "SELECT") this.L.input(t); return; }
    if (t.id === "d-rlt") { clearTimeout(this._rt); this._rt = setTimeout(() => { if (this.sub && this.sub.startsWith("rl|")) this.R.text(v); }, 350); return; }
    if (t.id === "d-q") { this.q = v; clearTimeout(this._qt); this._qt = setTimeout(() => { const b = this._$("[data-list]"); if (!b) return; if (b.dataset.list === "ent") b.innerHTML = this._entList(); else if (b.dataset.list === "rule") b.innerHTML = this.R.list(); else if (b.dataset.list === "other") b.innerHTML = this._otherList(); else this._dashList(this._du); }, 150); return; }
    if (!k || t.tagName === "SELECT") return;
    if (this.auto) { this.A.input(k, v); if (this.commit(k)) { clearTimeout(this._it); this._it = setTimeout(() => this._stage(), 250); } return; }
    this._w = null; const c = this.sel && this.sel.p ? this.work(this.get(this.sel.p)) : null, [a, b] = k.split(":");
    if (a === "name") { if (v) c[b] = v; else delete c[b]; } else if (a === "num") { if (v === "") delete c[b]; else c[b] = +v; }
    else if (a === "sectitle") this.conts[this.sel.s].title = v;
    else if (k === "page:title") this.view.title = v;
    else if (k === "page:path") return; // erst beim Verlassen des Feldes
    if (this.commit(k)) { clearTimeout(this._it); this._it = setTimeout(() => { this._stage(); if (a === "page") this._tabs(); }, 250); }
  }
  _change(e) {
    const t = e.target, k = t.dataset.k, v = t.value; if (k === "devas") { this.as = v; this.sel = this.sel && this.sel.add ? null : this.sel; this.render(); return; } if (k === "devown") { try { if (v) localStorage.setItem(DEVICE_KEY, v); else localStorage.removeItem(DEVICE_KEY); } catch (e2) { this.toast("Dieser Browser speichert nichts."); return; } _devInfo = null; this.render(); this.toast("Gemerkt. Gilt nur in diesem Browser."); return; }
    if (this.tool) { if (this.tool === "labels") this.L.input(t); else this.X.change(t); return; }
    this._w = null; const c = this.sel && this.sel.p ? this.work(this.get(this.sel.p)) : null;
    if (t.id === "d-ds") { this._dashList(v); return; }
    if (this.auto) return;
    if (k === "page:path") {
      const p = slug(v) || this.view.path, old = this.view.path; if (p === old) { t.value = old; return; }
      if (this._paths().some((x) => x[0] === p)) { this.toast(`Den Pfad „${p}“ gibt es schon.`); t.value = old; return; }
      this.view.path = p; if (this.cfg.home_path === old) this.cfg.home_path = p; this.path = p; this.commit(); this.render(); this.toast("Pfad geändert. Knöpfe, die auf den alten Pfad zeigen, bitte anpassen."); return;
    }
    if (k === "tap") { if (v === "own") return; if (!v) delete c.tap_action; else c.tap_action = v === "none" ? { action: "none" } : { action: "navigate", navigation_path: absPath(this.cfg, this._paths()[0][0]) }; this.changed(); }
    if (k === "nav" && v) { c.tap_action = { action: "navigate", navigation_path: absPath(this.cfg, v) }; this.changed(); }
  }

  // ---- Ziehen und Größe ändern: Maus überall auf der Karte, Finger nur am Griff (sonst ließe sich nicht scrollen)
  _down(e) {
    if (e.button) return; if (this.tool) { this.X.down(e); return; } if (this.auto) { this.A.down(e); return; }
    const rs = e.target.closest("[data-rs]"), grip = e.target.closest("[data-grip]"), el = e.target.closest(".cell[data-p]");
    if (!el || (!rs && !grip && (e.pointerType !== "mouse" || !e.target.classList.contains("shd")))) return;
    const p = el.dataset.p, c = this.get(p);
    if (rs) { this._resize(e, el, this.opts(el._conf || c, el.querySelector(":scope>hui-card")), (g) => { const w = this.work(this.get(p)); w.grid_options = { ...(w.grid_options || {}), ...g }; this.changed(); }); return; }
    this._drag(e, el, this.label(c), ".cell[data-p]", (box, over, after) => { const l = box.dataset.l; if (this.dev !== "all") { if (!over) return { l, i: null }; const sq = this.seq(this.contOf(l)), j = sq.findIndex((x) => x.i === this.split(over.dataset.p)[1]); return { l, i: after ? (sq[j + 1] || { i: null }).i : sq[j].i }; } const i = over ? this.split(over.dataset.p)[1] + (after ? 1 : 0) : null; return { l, i: over && i < this.list(l).length ? i : null }; }, (to) => {
      if (this.dev !== "all") { if (to.l !== this.split(p)[0]) { this.toast("In einen anderen Abschnitt ziehst du nur mit „Gestalten für: Alle“."); return; } if (this.moveDev(to.l, this.split(p)[1], to.i)) { this.sel = { p }; this.changed(); } return; }
      this.baseOrder(this.split(p)[0], to.l); const [l, i] = this.split(p), src = this.list(l), dst = this.list(to.l), ref = to.i === null ? null : dst[to.i]; if (ref === c) return;
      src.splice(i, 1); const at = ref ? dst.indexOf(ref) : dst.length; dst.splice(at < 0 ? dst.length : at, 0, c);
      if (this.commit()) { const np = this.find(c); this.open = np.split("/").length > 2 ? this.split(np)[0] : ""; this.sel = { p: np }; this.sub = null; this._stage(); this._panel(); this._show(); }
    });
  }
  _track(m, u, x) { const o = [["pointermove", m], ["pointerup", u], ["pointercancel", x]]; o.forEach(([n, f]) => window.addEventListener(n, f)); return () => o.forEach(([n, f]) => window.removeEventListener(n, f)); }
  _eatClick() { this._eat = true; setTimeout(() => { this._eat = false; }, 60); }
  _resize(e, el, o, put) {
    e.preventDefault(); const x0 = e.clientX, y0 = e.clientY, r = el.getBoundingClientRect(), g = el.parentElement, span = +getComputedStyle(g).getPropertyValue("--span") || 1, cw = (g.clientWidth + 8) / (12 * span), wasW = o.columns === "full" ? 12 * span : o.columns;
    let on = false, w = wasW, h = o.rows; const lab = document.createElement("span"); lab.className = "szl";
    const off = this._track((v) => {
      on = true; w = Math.max(o.min_columns || 1, Math.min(o.max_columns || 12 * span, 12 * span, Math.round((r.width + v.clientX - x0 + 8) / cw)));
      const hh = Math.max(o.min_rows || 1, Math.min(o.max_rows || 12, Math.round((r.height + v.clientY - y0 + 8) / 64))); h = o.rows === "auto" && Math.abs(v.clientY - y0) < 24 ? "auto" : hh;
      el.classList.remove("full"); el.classList.toggle("fit", h !== "auto"); el.style.setProperty("--c", w); el.style.setProperty("--r", h === "auto" ? 1 : h); lab.textContent = `${w} × ${h}`; el.append(lab);
    }, () => { off(); lab.remove(); if (!on) return; this._eatClick(); if (w === wasW && h === o.rows) { this._size(el); return; } put({ ...(w !== wasW ? { columns: w } : {}), ...(h !== o.rows ? { rows: h } : {}) }); }, () => { off(); lab.remove(); this._size(el); });
  }
  /** resolve(Liste, Karte darunter oder null, dahinter?) liefert das Ziel oder null; drop(Ziel) führt es aus */
  _drag(e, el, label, sel, resolve, drop) {
    const x0 = e.clientX, y0 = e.clientY, r = el.getBoundingClientRect(); let on = false, gh, mk, to = null;
    const end = (ok) => { off(); if (gh) gh.remove(); if (mk) mk.remove(); el.classList.remove("drag"); if (!on) return; this._eatClick(); if (ok && to) drop(to); };
    const off = this._track((v) => {
      if (!on) {
        if (Math.hypot(v.clientX - x0, v.clientY - y0) < 7) return; on = true; gh = document.createElement("div"); gh.className = "ghost"; gh.textContent = label; gh.style.width = Math.min(r.width, 260) + "px"; gh.style.height = Math.min(r.height, 72) + "px";
        mk = document.createElement("div"); mk.className = "mark"; this.dz.append(gh, mk); el.classList.add("drag");
      }
      gh.style.left = v.clientX - Math.min(r.width, 260) / 2 + "px"; gh.style.top = v.clientY - 24 + "px";
      if (v.clientY < 130) window.scrollBy(0, -12); else if (v.clientY > innerHeight - 70) window.scrollBy(0, 12);
      const u = this.ed.shadowRoot.elementFromPoint(v.clientX, v.clientY); to = null; mk.style.display = "none"; if (!u || !u.closest) return;
      const box = u.closest("[data-l]"); let over = u.closest(sel); if (!box || !this.dz.contains(box) || box === el || el.contains(box)) return; // nie in sich selbst
      if (over && over.contains(box)) over = null; if (over === el) return; const add = box.querySelector(":scope>.dadd");
      let b, x, y, w = 4, hh;
      if (over) {
        b = over.getBoundingClientRect(); const wide = b.width > box.clientWidth * 0.9, after = wide ? v.clientY > b.top + b.height / 2 : v.clientX > b.left + b.width / 2;
        to = resolve(box, over, after); if (wide) { x = b.left; w = b.width; hh = 4; y = after ? b.bottom + 2 : b.top - 6; } else { x = after ? b.right + 2 : b.left - 6; y = b.top; hh = b.height; }
      } else { b = (add || box).getBoundingClientRect(); to = resolve(box, null, false); x = add ? b.left - 6 : b.left; y = add ? b.top : b.bottom; w = add ? 4 : b.width; hh = add ? b.height : 4; }
      if (to) Object.assign(mk.style, { display: "block", left: x + "px", top: y + "px", width: w + "px", height: hh + "px" });
    }, () => end(true), () => end(false));
  }
}

/**
 * Rahmen um den Editor. Home Assistant erzeugt das Dashboard neu, sobald sich irgendwo ein Gerät, Label oder Bereich
 * ändert – ohne den Rahmen wären dann alle ungespeicherten Änderungen weg. Er übernimmt den laufenden Editor.
 */
let _live = null;
class HomeCockpitEditorHost extends HTMLElement {
  setConfig() {}
  getCardSize() { return 12; }
  set hass(h) { this._h = h; if (this._ed) this._ed.hass = h; }
  connectedCallback() {
    this.style.display = "block"; const key = location.pathname.split("/")[1], l = _live; if (this._ed && this._ed.parentNode === this) return;
    const keep = l && l.key === key && (l.on || Date.now() - l.gone < 5000) && (l.ed._dirty || (l.ed._design && l.ed._design.active)) && !location.hash.startsWith(DESIGN_HASH);
    this._ed = keep ? l.ed : document.createElement("home-cockpit-editor"); const y = keep ? l.y : 0;
    _live = { key, ed: this._ed, host: this, on: true, y }; this._s = () => { if (_live && _live.host === this) _live.y = window.scrollY; }; if (this._h) this._ed.hass = this._h; this.appendChild(this._ed);
    window.addEventListener("scroll", this._s, { passive: true }); if (y) [60, 400].forEach((t) => setTimeout(() => { if (Math.abs(window.scrollY - y) > 4 && _live && _live.host === this) window.scrollTo(0, y); }, t));
  }
  disconnectedCallback() { window.removeEventListener("scroll", this._s); if (_live && _live.host === this) { _live.on = false; _live.gone = Date.now(); } }
}

/** Runder Knopf „Gestalten“ auf den Seiten – nur für Admins (das Dashboard wird je Benutzer erzeugt). */
class HomeCockpitDesignButton extends HTMLElement {
  setConfig(c) {
    this._c = c || {}; if (this.shadowRoot) return;
    this.attachShadow({ mode: "open" }).innerHTML = `<style>:host{display:block;height:0}
      button{position:fixed;right:calc(16px + env(safe-area-inset-right,0px));bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:3;height:48px;border-radius:24px;border:0;padding:0 18px 0 14px;display:flex;align-items:center;gap:8px;
      background:#1f2b33;color:#fff;font:500 15px Roboto,system-ui,sans-serif;cursor:pointer;box-shadow:0 3px 10px #0005} button:focus-visible{outline:3px solid var(--primary-color);outline-offset:2px}</style>
      <button><ha-icon icon="mdi:palette-outline"></ha-icon>Gestalten</button>`;
    this.shadowRoot.querySelector("button").addEventListener("click", () => {
      history.pushState(null, "", `${this._c.base}homecockpit${DESIGN_HASH}${encodeURIComponent(this._c.path)}`);
      window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
    });
  }
  set hass(h) { this._h = h; }
  getCardSize() { return 0; }
  getGridOptions() { return { columns: "full", rows: "auto" }; }
}

// ---------------------------------------------------------------------------
// Registrierung (doppeltes Laden der Ressource darf nicht crashen)
// ---------------------------------------------------------------------------

const define = (tag, cls) => { if (!customElements.get(tag)) customElements.define(tag, cls); };
define("ll-strategy-dashboard-home-cockpit", HomeCockpitDashboardStrategy);
define("ll-strategy-view-home-cockpit-floor", HomeCockpitFloorViewStrategy);
define("ll-strategy-view-home-cockpit-room", HomeCockpitRoomViewStrategy);
define("ll-strategy-view-home-cockpit-unassigned", HomeCockpitUnassignedViewStrategy);
define("ll-strategy-view-home-cockpit-page", HomeCockpitPageViewStrategy);
define("home-cockpit-editor", HomeCockpitEditor);
define("home-cockpit-editor-host", HomeCockpitEditorHost);
define("home-cockpit-design-button", HomeCockpitDesignButton);

// Ab HA 2026.5: im Dialog „Dashboard hinzufügen“ unter „Community-Dashboards“ anbieten –
// dann braucht man zum Anlegen kein YAML mehr.
window.customStrategies = window.customStrategies || [];
if (!window.customStrategies.some((x) => x.type === "home-cockpit")) {
  window.customStrategies.push({
    type: "home-cockpit",
    strategyType: "dashboard",
    name: "HomeCockpit",
    description: "Dashboard nach Regeln (Etagen, Räume, Labels) – mit grafischem Editor im Tab „HomeCockpit“.",
  });
}

// Für den Editor und für Tests
window.HomeCockpit = { VERSION, detectDevice, devView, explain: explainAll, slug, DEFAULT_ROOM, makeTemplate, fillPlaceholders };

console.info(`%c HOME COCKPIT %c ${VERSION} `, "background:#0b5cad;color:#fff;font-weight:700", "background:#e3eefa;color:#0b5cad");
