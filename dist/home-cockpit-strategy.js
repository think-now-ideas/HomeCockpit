/*
 * HomeCockpit – Dashboard-Strategie für Home Assistant
 * ====================================================
 * Version 0.4.0 · Stand 24.12.2026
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

const VERSION = "0.4.0";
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

  const sortAreas = (ids) => {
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
        icon: area.icon || "mdi:door",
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
  const result = blocks.map((block) => ({ block, hits: [] }));
  // Vergabe-Reihenfolge: `order` (Indizes) oder Baustein-Reihenfolge; geteilte Bausteine zuletzt
  const order = opts.order || result.map((_, i) => i);
  for (const pass of [false, true]) {
    order.map((i) => result[i]).forEach((r) => {
      if (!!r.block.shared !== pass) return;
      const blockEx = asList(r.block.exclude); // Ausnahmen je Baustein („hier nicht zeigen“)
      let hits = ents.filter((e) => (pass || !claimed.has(e.entity_id)) && !blockEx.includes(e.entity_id)
        && matchBlock(e, r.block, ctx));
      // bevorzugte Entitäten (z. B. Raumfühler aus Home Rhythm) zuerst – wichtig bei `limit`
      const pref = opts.prefer;
      hits.sort((a, b) => (pref ? pref.has(b.entity_id) - pref.has(a.entity_id) : 0) || a.name.localeCompare(b.name, "de"));
      if (r.block.limit) hits = hits.slice(0, r.block.limit); // erst begrenzen, dann vergeben
      if (!pass) hits.forEach((e) => claimed.add(e.entity_id));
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

async function buildCards(block, ents, area, config) {
  const kind = block.card || "tile";
  const short = (e) => shortName(e.name, area && area.name, config.shorten_names !== false);
  const extra = block.card_options || {}; // beliebige Zusatzoptionen je Karte durchreichen

  switch (kind) {
    case "entities":
      return [{
        type: "entities",
        title: block.title === false ? undefined : block.name,
        show_header_toggle: false,
        state_color: true,
        entities: ents.map((e) => ({ entity: e.entity_id, name: short(e) })),
        ...extra,
      }];
    case "thermostat":
      return ents.map((e) => withVisibility(
        { type: "thermostat", entity: e.entity_id, show_current_as_primary: true, ...extra }, block, e.entity_id));
    case "graph":
      // Verlauf wie im Bestand: Sensor-Karte mit Linie
      return ents.map((e) => ({
        type: "sensor", entity: e.entity_id, graph: "line", detail: 2,
        hours_to_show: block.hours || 96, name: short(e),
        grid_options: { columns: 12, rows: 3 }, ...extra,
      }));
    case "home-rhythm": {
      if (!(await cardAvailable("home-rhythm-card"))) {
        return [{ type: "markdown", content: "⚠️ `home-rhythm-card` ist nicht geladen (Ressourcen prüfen)." }];
      }
      return area ? [hrCardConf(config, area, block.layout || "standard", extra)] : [];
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
        ...extra,
      }, block, e.entity_id));
  }
}

/** Abschnitt aus Bausteinen (mit Zwischenüberschriften, leere Bausteine fallen weg). */
async function sectionFromBlocks(assigned, area, config) {
  const cards = [];
  for (const { block, hits } of assigned) {
    if (!hits.length) continue; // „Wenn leer: ausblenden“
    const kind = block.card || "tile";
    if (block.heading !== false && kind !== "entities" && block.name) {
      cards.push({ type: "heading", heading: block.name, heading_style: "subtitle" });
    }
    cards.push(...(await buildCards(block, hits, area, config)));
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
    if (hass.user && hass.user.is_admin && config.editor !== false && config.design_button !== false) {
      const own = new Set([...asList(config.views_before), ...asList(config.views_after)].filter((v) => v && !v.link).map((v) => v.path));
      views.forEach((v, i) => { if (v && !v.strategy && v.path && own.has(v.path)) views[i] = appendCard(v, { type: "custom:home-cockpit-design-button", path: v.path, base: absPath(config, "") }); });
    }

    // 7. Editor – nur für Admins (das Dashboard wird je Benutzer erzeugt)
    if (hass.user && hass.user.is_admin && config.editor !== false) {
      views.push({ title: "HomeCockpit", path: "homecockpit", icon: "mdi:cog-outline", type: "panel",
        cards: [{ type: "custom:home-cockpit-editor" }] });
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

class HomeCockpitFloorViewStrategy extends HTMLElement {
  static async generate(config, hass) {
    const parent = config.parent || {};
    const { floors } = buildLayout(parent, hass);
    const floor = floors.find((f) => f.floor_id === config.floor_id);
    if (!floor) return { type: "sections", sections: [] };
    const ents = collectEntities(hass);
    const meters = meterDevicesOf(ents);
    const hrMap = await loadHomeRhythm(hass);
    const hrCard = Object.keys(hrMap).length && parent.home_rhythm !== false && await cardAvailable("home-rhythm-card");

    const roomCards = floor.areas.map((a) => {
      const inArea = ents.filter((e) => e.area_id === a.area_id);
      const fixedLead = byArea(parent.room_lead, { area_id: a.area_id, name: a.name });
      // Räume, die Home Rhythm kennt: Raumknopf von Home Rhythm (Symbol → Bedien-Fenster, Fläche → Raumseite).
      // Ein fest eingestellter `room_lead` hat Vorrang.
      if (hrCard && !fixedLead && hrRoomFor(parent, hrMap, a)) {
        const areaIcon = ((hass.areas || {})[a.area_id] || {}).icon;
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
    });

    // Live-Hinweis: offene Fenster/Türen der Etage (nur sichtbar, solange offen)
    const openings = ents.filter((e) => floor.areas.some((a) => a.area_id === e.area_id)
      && e.domain === "binary_sensor" && ["window", "door", "opening"].includes(e.device_class)
      && !excludedWhy(e, parent));

    const sections = [{ type: "grid", cards: [
      { type: "heading", heading: floor.name, heading_style: "title" }, ...roomCards] }];
    if (openings.length && parent.floor_openings !== false) {
      sections.push({ type: "grid", cards: [
        { type: "heading", heading: "Offen", heading_style: "subtitle", icon: "mdi:window-open-variant",
          visibility: [{ condition: "or", conditions: openings.map((e) => ({ condition: "state", entity: e.entity_id, state: "on" })) }] },
        ...openings.map((e) => withVisibility({ type: "tile", entity: e.entity_id },
          { visible_state: "on" }, e.entity_id)),
      ] });
    }
    return { type: "sections", max_columns: parent.max_columns || 2, sections };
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
    const ctx = { hass, labels: await loadLabels(hass) };
    const hr = hrRoomFor(parent, await loadHomeRhythm(hass), area);
    // Gemeinsam verteilen, damit „erster Treffer gewinnt“ über beide Spalten gilt
    const { left, result, hr: hrUsed } = planRoom(parent, area, ctx, collectEntities(hass), hr);
    const hand = byArea(parent.room_cards, area) || {};

    const leftCards = [...asList(hand.before),
      ...(await sectionFromBlocks(result.slice(0, left.length), area, parent))];
    const hrCards = !hrUsed ? [] : (await cardAvailable("home-rhythm-card"))
      ? [hrCardConf(parent, area, "tablet")]
      : [{ type: "markdown", content: "⚠️ `home-rhythm-card` ist nicht geladen (Ressourcen prüfen)." }];
    const rightCards = [...hrCards,
      ...(await sectionFromBlocks(result.slice(left.length), area, parent)), ...asList(hand.after)];

    const sections = [];
    if (leftCards.length) sections.push({ type: "grid", cards: leftCards });
    if (rightCards.length) sections.push({ type: "grid", cards: rightCards });
    if (!sections.length) {
      sections.push({ type: "grid", cards: [{ type: "markdown",
        content: `Im Bereich **${area.name}** passt noch nichts zu den Bausteinen.` }] });
    }
    return { type: "sections", max_columns: parent.max_columns || 2, sections };
  }
}

// ---------------------------------------------------------------------------
// View-Strategie: eigene Seite → je Baustein ein Abschnitt (optional je Bereich gruppiert)
// ---------------------------------------------------------------------------

/** onlyIndex: nur diesen Baustein darstellen (Editor-Vorschau), Vergabe aber wie auf der echten Seite */
async function buildPageSections(page, config, hass, onlyIndex) {
  const ctx = { hass, labels: await loadLabels(hass) };
  const ents = collectEntities(hass).filter((e) => !excludedWhy(e, config));
  const blocks = asList(page.blocks);
  const { result } = assignBlocks(ents, blocks, ctx);
  const areas = hass.areas || {};
  const sections = [];
  for (const [ri, { block, hits }] of result.entries()) {
    if (!hits.length || (onlyIndex !== undefined && ri !== onlyIndex)) continue;
    if (block.group_by === "area") {
      // ein Abschnitt je Bereich, z. B. „Alle Thermostate“ nach Räumen
      const byA = {};
      hits.forEach((e) => (byA[e.area_id || "_"] = byA[e.area_id || "_"] || []).push(e));
      const ids = Object.keys(byA).sort((a, b) => lower((areas[a] || {}).name || "~").localeCompare(lower((areas[b] || {}).name || "~"), "de"));
      for (const id of ids) {
        const area = areas[id] || null;
        sections.push({ type: "grid", cards: [
          { type: "heading", heading: area ? area.name : "Ohne Bereich", heading_style: "title" },
          ...(await buildCards(block, byA[id], area, config)),
        ] });
      }
    } else {
      const cards = await sectionFromBlocks([{ block: { ...block, heading: false }, hits }], null, config);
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
    return { type: "sections", max_columns: page.max_columns || parent.max_columns || 3, sections };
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
  const ctx = { hass, labels: await loadLabels(hass) };
  const { floors } = buildLayout(config, hass);
  const onHand = collectEntityIds([config.views_before, config.views_after, config.room_cards]);
  const areaInfo = {};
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
    result.forEach(({ block, hits }) => hits.forEach((e) => {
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
    if (!this._design.start(path)) this._status("Noch keine feste Seite vorhanden – zuerst „Aus Bestand übernehmen“.");
  }

  /** URL-Pfad dieses Dashboards: /mein-dashboard/… → "mein-dashboard", /lovelace/… → null */
  get _urlPath() {
    const seg = (location.pathname.split("/")[1] || "lovelace");
    return seg === "lovelace" ? null : seg;
  }

  async _init() {
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `<style>${EDITOR_CSS}${DESIGN_CSS}</style><div id="root"><div class="wrap"><div class="col">HomeCockpit-Editor lädt …</div></div></div>`;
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
        <div><div class="small">${where}</div><div style="font-size:20px;font-weight:700">${esc(b.name || "(ohne Name)")}</div></div>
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
      <div><div class="lbl" style="margin-bottom:6px">Für alle Geräte mit …</div>
        ${this._ruleGroups(b, "any") || `<div class="small">Keine Regel – passt auf alles${isRoom ? " im Raum" : ""}.</div>`}
        <div class="row" style="margin-top:8px"><button class="b mini" data-act="addGroup" data-key="any">+ ODER-Gruppe</button></div>
        <div class="small" style="margin-top:4px">In einer Gruppe gilt UND, mehrere Werte mit Komma = einer davon.</div>
      </div>
      <div><div class="lbl" style="margin-bottom:6px">Nicht …</div>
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
    return `<div class="row" style="justify-content:space-between"><div><div class="small">Eigene Seite</div>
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
      <div class="small">Hinweis: Wenn eine Handseite denselben Pfad hat, ersetze sie in „Start & Handseiten“ (entfernen), sonst gibt es den Pfad doppelt.</div>`;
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
      ${chk("design_button", "Knopf „Gestalten“ auf festen Seiten zeigen (nur für Admins)")}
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
          const el = await h.createCardElement(conf);
          if (el && el.constructor && el.constructor.getConfigElement) await el.constructor.getConfigElement();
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
        ed.value = clone(card);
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
          this._replaceCard(conf, quiet);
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
      else if (v.type === "panel" && asList(v.cards).some((c) => c.type === "custom:home-cockpit-editor")) { action = "skip"; why = "HomeCockpit-Editor"; }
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
      case "pickTemplate": this._pick = null; await this._renderPicker(""); break;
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
    this._sel = { kind: "floors" };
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
.tag{position:absolute;left:8px;top:-9px;z-index:3;font-size:12px;line-height:1;padding:3px 7px;border-radius:9px;background:var(--primary-color);color:#fff;pointer-events:none}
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

class HomeCockpitDesign {
  constructor(ed) {
    this.ed = ed; this.hist = []; this.fut = []; this.last = JSON.stringify(ed._cfg);
    this.sel = null; this.open = ""; this.sub = null; this.pool = new Map(); this.live = new Set(); this.q = "";
    this.dz = document.createElement("div"); this.dz.id = "dz";
    this.dz.innerHTML = `<div class="dbar"></div><div class="dtabs"></div><div class="dstrip"></div><div class="dbody"><div class="dstage"></div><div class="dps" style="display:contents"></div></div><div class="dts" role="status"></div>`;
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
      if ((e.key === "Enter" || e.key === " ") && e.target.classList.contains("shd")) { e.preventDefault(); this._select(e.target.parentElement.dataset.p); }
      if (e.key === "Escape" && this.sel) { this._close(); }
    });
    this._ro = new ResizeObserver(() => { const n = this._cols(); if (n !== this.nCols) this._stage(); });
    this._ro.observe(this._$(".dstage"));
  }

  _$(s) { return this.dz.querySelector(s); }
  get cfg() { return this.ed._cfg; }
  get pages() { return ["views_before", "views_after"].flatMap((key) => asList(this.cfg[key]).map((view, v) => ({ key, v, view }))); }
  get page() { return this.pages.find((p) => p.view.path === this.path) || this.pages[0]; }
  get view() { return this.page.view; }
  get conts() { return this.ed._containers(this.view); }

  start(path) {
    this.path = path; if (!this.pages.length) return false;
    this.path = this.page.view.path; this.sel = null; this.open = ""; this.sub = null;
    this.ed._root.classList.add("design"); this.active = true;
    this.last = JSON.stringify(this.cfg); this.render(); return true;
  }
  stop() { this.active = false; this._freeMain(); this.ed._root.classList.remove("design"); this.ed._renderAll(); }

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
    const now = JSON.stringify(this.cfg); if (now === this.last) return false;
    if (!tag || tag !== this.tag) { this.hist.push(this.last); if (this.hist.length > 80) this.hist.shift(); }
    this.tag = tag || null; this.fut = []; this.last = now; this._dirty(); return true;
  }
  _dirty() { this.ed._dirty = this.last !== JSON.stringify(this.ed._norm); this._bar(); }
  _step(from, to) { if (!from.length) return; to.push(this.last); this.last = from.pop(); this.ed._cfg = JSON.parse(this.last); this.tag = null;
    if (this.sel && this.sel.p && !this.get(this.sel.p)) this.sel = null; if (this.sel && this.sel.s !== undefined && !this.conts[this.sel.s]) this.sel = null;
    if (this.open && !this.isGroup(this.get(this.open))) this.open = ""; this.sub = null; this._dirty(); this.render(); }
  changed(tag, panel = true) { if (this.commit(tag)) { this._stage(); if (panel) this._panel(); } }
  /** Änderung aus einem eingesetzten Formular des Editor-Tabs (Regel, verknüpfte Seite) */
  fromEditor() {
    const act = this.ed.shadowRoot.activeElement, link = this.sel && this.sel.page, had = link && !!this.dz.querySelector("[data-main=hpage]");
    if (!this.commit(act && act.id ? "ed:" + act.id : null)) return;
    clearTimeout(this._et); this._et = setTimeout(() => {
      if (!this.active) return;
      if (had && (!this.pages.some((p) => p.view.path === this.path) || !this.view.link)) { this.path = this.page.view.path; this.sel = null; this.render(); return; }
      this._tabs(); this._stage();
    }, 300);
  }
  toast(t) { const b = this._$(".dts"); b.innerHTML = `<div class="dtoast">${esc(t)}</div>`; clearTimeout(this._tt); this._tt = setTimeout(() => { b.innerHTML = ""; }, 4200); }

  // ---- Zeichnen
  render() { this.dz.classList.toggle("dkm", !!(this.ed._hass.themes && this.ed._hass.themes.darkMode)); this._bar(); this._tabs(); this._stage(); this._panel(); }
  _bar() {
    this._$(".dbar").innerHTML = `<button data-d="quit" aria-label="Schließen"><ha-icon icon="mdi:close"></ha-icon></button><b>Gestalten</b>
      <button data-d="undo" aria-label="Rückgängig" ${this.hist.length ? "" : "disabled"}><ha-icon icon="mdi:undo"></ha-icon></button>
      <button data-d="redo" aria-label="Wiederholen" ${this.fut.length ? "" : "disabled"}><ha-icon icon="mdi:redo"></ha-icon></button>
      <button data-d="classic" aria-label="Alle Einstellungen"><ha-icon icon="mdi:cog"></ha-icon></button>
      <button class="save" data-d="save">${this.ed._dirty ? "Speichern" : "Fertig"}</button>`;
  }
  _tabs() {
    this._$(".dtabs").innerHTML = this.pages.map((p) => `<button data-d="tab" data-path="${esc(p.view.path)}" aria-pressed="${p.view === this.view}">${esc(p.view.title || p.view.path)}</button>`).join("")
      + `<button data-d="newpage" aria-label="Neue feste Seite"><ha-icon icon="mdi:plus"></ha-icon></button>`;
    const v = this.view, sec = Array.isArray(v.sections);
    this._$(".dstrip").innerHTML = this.ask ? `<span><b>Änderungen verwerfen?</b> Sie sind noch nicht gespeichert.</span><button class="db" data-d="quit2">Verwerfen</button><button class="db pri" data-d="stay">Weiter gestalten</button>`
      : `<span>${v.link ? "<b>Verknüpfte Seite.</b> Sie kommt live aus einem anderen Dashboard und wird dort bearbeitet." : sec ? "<b>Feste Seite.</b> Karte antippen zum Ändern, am Griff ziehen zum Verschieben."
        : "<b>Seite ohne Raster.</b> Reihenfolge und Inhalt lassen sich ändern, die Größe erst nach dem Umwandeln."}</span>${!v.link && !sec ? `<button class="db" data-d="tosec">In Raster umwandeln</button>` : ""}<button class="db" data-d="page">Seite einstellen</button>`;
  }
  _cols() {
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
  setHass(h) { this.live.forEach((el) => { el.hass = h; }); }
  opts(card, el) {
    let o = {}; try { o = (el && el.getGridOptions && el.getGridOptions()) || {}; } catch (e) { o = {}; }
    if (card.type === BLOCK_CARD) o = { columns: 12, rows: "auto" };
    o = { columns: 12, rows: "auto", ...o, ...(card.grid_options || {}) };
    if (typeof o.rows === "number") o.rows = Math.min(Math.max(o.rows, o.min_rows || 1), o.max_rows || 99);
    if (typeof o.columns === "number") o.columns = Math.min(Math.max(o.columns, o.min_columns || 1), o.max_columns || 99);
    return o;
  }
  _size(cell) {
    const c = this.get(cell.dataset.p) || cell._conf; if (!c || cell.dataset.g !== "1") return;
    const o = this.opts(c, cell.querySelector(":scope>hui-card"));
    cell.classList.toggle("full", o.columns === "full"); cell.classList.toggle("fit", typeof o.rows === "number");
    cell.style.setProperty("--c", o.columns === "full" ? 12 : o.columns); cell.style.setProperty("--r", typeof o.rows === "number" ? o.rows : 1);
  }
  _sizes() { this.dz.querySelectorAll(".cell[data-g='1']").forEach((c) => this._size(c)); }
  _sizeSoon() { clearTimeout(this._st); this._st = setTimeout(() => this._sizes(), 60); }

  _cell(c, p) {
    const d = document.createElement("div"); d.className = "cell"; d.dataset.p = p; d.dataset.g = this.inGrid(p) ? "1" : "0";
    const grp = this.isGroup(c), opened = grp && (this.open === p || this.open.startsWith(p + "/"));
    if (opened) {
      d.classList.add("open"); const g = document.createElement("div"); g.dataset.l = p;
      g.className = "gin" + (c.type === "horizontal-stack" ? " h" : c.type === "grid" ? " g" : ""); if (c.type === "grid") g.style.setProperty("--gc", c.columns || 3);
      c.cards.forEach((x, i) => g.appendChild(this._cell(x, p + "/" + i)));
      if (!c.cards.length) g.innerHTML = `<div class="ph">Leere Gruppe – zieh Karten hier hinein.</div>`;
      d.appendChild(g);
    } else if (isPopupCard(c)) d.insertAdjacentHTML("beforeend", `<div class="ph"><b>Pop-up: ${esc(c.name || c.title || c.hash || (asList(c.cards).find(isPopupCard) || {}).name || "")}</b><div class="small">Öffnet sich im Dashboard, hier nur als Platzhalter</div></div>`);
    else if (c.type === BLOCK_CARD) {
      const g = document.createElement("div"); g.className = "dgrid"; d.appendChild(g); d.insertAdjacentHTML("beforeend", `<span class="tag">automatisch</span>`); this._fillBlock(g, c);
    } else d.appendChild(this._el(c));
    if (c.visibility) d.insertAdjacentHTML("beforeend", `<span class="tag c">nur bei Bedingung</span>`);
    if (grp) d.classList.add("isgrp");
    if (opened) d.insertAdjacentHTML("beforeend", `<button class="gtag" data-d="gsel" data-path="${p}">${esc(this.label(c))}</button>`);
    d.insertAdjacentHTML("beforeend", `<div class="shd" tabindex="0" role="button" aria-label="${esc(this.label(c))}"></div><span class="grip" data-grip></span>${this.inGrid(p) ? `<span class="rs" data-rs></span>` : ""}`);
    return d;
  }
  async _fillBlock(g, c) {
    const key = JSON.stringify(c.block), stamp = this._stamp;
    this._blk = this._blk || new Map();
    if (!this._blk.has(key)) {
      const ents = collectEntities(this.ed._hass).filter((e) => !excludedWhy(e, this.cfg));
      this._blk.set(key, await sectionFromBlocks(assignBlocks(ents, [c.block], this.ed._ctx).result, null, this.cfg));
    }
    if (stamp !== this._stamp) return;
    const cards = this._blk.get(key);
    if (!cards.length) g.innerHTML = `<div class="ph" style="grid-column:1/-1">Keine Treffer – Regel anpassen.</div>`;
    cards.forEach((x) => { const d = document.createElement("div"); d.className = "cell"; d.dataset.g = "1"; d._conf = x; d.appendChild(this._el(x)); g.appendChild(d); });
    this._sizeSoon();
  }
  _stage() {
    const st = this._$(".dstage"), v = this.view, n = (this.nCols = this._cols());
    this._stamp = (this._stamp || 0) + 1; this._old = this.pool; this.pool = new Map(); this.live = new Set(); this._blkClean();
    const box = document.createElement("div"); box.className = "dcont"; box.style.gridTemplateColumns = `repeat(${n},minmax(0,1fr))`; box.style.maxWidth = n * 500 + (n - 1) * 32 + "px";
    if (v.link) box.innerHTML = `<div class="ph" style="grid-column:1/-1"><b>${esc(v.title || v.path)}</b><div class="small">Dashboard „${esc(v.link.dashboard || "Übersicht")}“, Seite „${esc(v.link.path)}“</div></div>`;
    else if (Array.isArray(v.sections)) v.sections.forEach((s, si) => {
      const span = Math.min(+s.column_span || 1, n), el = document.createElement("section");
      el.className = "dsec"; el.dataset.s = si; el.style.gridColumn = `span ${span}`;
      el.innerHTML = `<button class="dsh" data-d="sec" data-s="${si}"><span>Abschnitt ${si + 1}${s.title ? " · " + esc(s.title) : ""}</span><ha-icon icon="mdi:pencil" style="--mdc-icon-size:18px"></ha-icon></button><div class="dgrid" data-l="${si}" style="--span:${span}"></div>`;
      const g = el.lastElementChild; asList(s.cards).forEach((c, i) => g.appendChild(this._cell(c, si + "/" + i)));
      g.insertAdjacentHTML("beforeend", `<button class="dadd" data-d="add" data-l="${si}"><ha-icon icon="mdi:plus"></ha-icon>Karte</button>`); box.appendChild(el);
    });
    else {
      const cols = [...Array(n)].map(() => { const c = document.createElement("div"); c.className = "gin"; c.dataset.l = "0"; box.appendChild(c); return c; });
      asList(v.cards).forEach((c, i) => cols[i % n].appendChild(this._cell(c, "0/" + i)));
      cols[0].insertAdjacentHTML("beforeend", `<button class="dadd" data-d="add" data-l="0"><ha-icon icon="mdi:plus"></ha-icon>Karte</button>`);
    }
    st.replaceChildren(box);
    if (Array.isArray(v.sections)) st.insertAdjacentHTML("beforeend", `<div style="margin:20px auto 0;max-width:${box.style.maxWidth}"><button class="db" data-d="secadd"><ha-icon icon="mdi:plus"></ha-icon>Abschnitt</button></div>`);
    this._sizes(); this._mark(); clearTimeout(this._s2); this._s2 = setTimeout(() => this._sizes(), 500);
  }
  _blkClean() { if (this._blk && this._blk.size > 40) this._blk.clear(); }
  _mark() {
    this.dz.querySelectorAll(".sel").forEach((x) => x.classList.remove("sel")); const s = this.sel; if (!s) return;
    const el = s.p ? this.dz.querySelector(`.cell[data-p="${s.p}"]`) : s.s !== undefined ? this.dz.querySelector(`.dsec[data-s="${s.s}"]`) : null;
    if (el) { el.classList.add("sel"); this._size(el); }
  }

  // ---- Feld
  _panel() {
    this._freeMain(); const s = this.sel, slot = this._$(".dps"), old = slot.querySelector(".dp"), y = old && this._pk === JSON.stringify([s, this.sub]) ? old.scrollTop : 0;
    this._pk = JSON.stringify([s, this.sub]);
    let h = ""; try { h = !s ? "" : s.page ? this._pPage() : s.s !== undefined ? this._pSec(s.s) : s.add !== undefined ? this._pAdd() : this.sub ? this._pSub() : this._pCard(s.p); } catch (e) { console.error(LOG, e); h = `<div class="nt">Fehler: ${esc(e.message)}</div>`; }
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
    const cell = this.dz.querySelector(`.cell[data-p="${p}"]`), o = this.opts(c, cell && cell.querySelector(":scope>hui-card")), lo = o.min_columns || 1, hi = o.max_columns || 12;
    const W = [[3, "klein"], [4, "Drittel"], [6, "halb"], [9, "breit"], [12, "ganz"]].filter(([v]) => v >= lo && v <= hi && (v !== 9 || o.columns === 9));
    const H = [["auto", "auto"], [1, "1"], [2, "2"], [3, "3"], [4, "4"], [5, "5"], [6, "6"]].filter(([v]) => v === "auto" ? !o.min_rows || o.rows === "auto" || (c.grid_options || {}).rows : v >= (o.min_rows || 1) && v <= (o.max_rows || 6));
    return this._sg("w", "Breite", W, o.columns === "full" ? 12 : o.columns) + this._sg("h", "Höhe in Zeilen", H, o.rows)
      + (W.length === 2 && lo >= 6 ? `<div class="nt">Schmaler als die Hälfte lässt Home Assistant diese Karte${c.type === "tile" && !c.vertical ? " nur mit „Symbol über dem Text“" : " nicht"} zu.</div>` : "")
      + (c.grid_options ? this._b("sizeauto", "restore", "Größe auf Standard") : "");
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
    const c = this.get(p); if (!c) return ""; const inG = p.split("/").length > 2, up = inG ? this._b("up", "arrow-left", "Zurück zur Gruppe") : "";
    if (this.isGroup(c)) return this._head(this.label(c), `${c.cards.length} ${c.cards.length === 1 ? "Karte" : "Karten"}, ${GROUP_TYPES[c.type]}`) + up
      + (this.open === p ? `<div class="nt">Die Gruppe ist offen. Tippe eine Karte darin an, zieh sie heraus oder zieh andere hinein.</div>${this._b("gclose", "check", "Gruppe schließen")}${this._b("addin", "plus", "Karte in die Gruppe")}`
        : `<button class="db pri" data-d="gopen">Gruppe öffnen</button><div class="nt">Geschlossen verschiebst und kopierst du alle Karten zusammen.</div>`)
      + this._sg("gtype", "Anordnung", Object.entries(GROUP_TYPES), c.type) + (c.type === "grid" ? this._sg("gcols", "Spalten", [1, 2, 3, 4].map((x) => [x, x]), c.columns || 3) : "")
      + this._sizeForm(p, c) + this._place(p) + this._b("gdis", "ungroup", "Gruppe auflösen");
    if (c.type === BLOCK_CARD) return this._head(this.label(c), "Automatischer Baustein") + up + (inG ? `<div class="nt">Regel ändern: Zieh den Baustein zuerst aus der Gruppe heraus.</div>`
      : `<details open><summary>Regel, Kartenart und Treffer</summary><div class="hideNav" data-main="hcard"></div></details>`) + this._place(p);
    const st = String(c.type || ""), pop = isPopupCard(c), nk = c.type === "heading" ? "heading" : ["entities", "glance", "markdown", "history-graph", "calendar", "todo-list", "statistics-graph"].includes(st) ? "title" : "name";
    const named = ["tile", "button", "gauge", "sensor", "heading", "entities", "glance", "history-graph", "light", "thermostat", "humidifier", "weather-forecast", "todo-list", "statistics-graph", "custom:bubble-card"].includes(st) || nk in c;
    const fn = (this.ed._hass.states[c.entity] || { attributes: {} }).attributes.friendly_name || "";
    return this._head(this.label(c), cardName(st) + (c.entity ? " · " + c.entity : "")) + up
      + (typeof c.entity === "string" || ["tile", "gauge", "sensor", "button"].includes(st) ? `<div><span class="l">Gerät</span><button class="db" style="width:100%" data-d="ent"><ha-icon icon="mdi:swap-horizontal"></ha-icon>${esc(fn || c.entity || "wählen")}</button></div>` : "")
      + this._sizeForm(p, c)
      + (st === "tile" ? `<div><span class="l">Farbe</span><div class="cw">${TILE_COLORS.map(([v, l]) => `<button data-d="color" data-v="${v}" aria-pressed="${(c.color || "") === v}" aria-label="${l}" title="${l}"><i style="background:${v === "primary" ? "#009ac7" : v ? `var(--${v}-color)` : "conic-gradient(#f5a300 50%,#78868e 0)"}"></i></button>`).join("")}</div></div>` : "")
      + (named ? this._in("name:" + nk, nk === "name" ? "Name" : "Überschrift", c[nk], "text", nk === "name" ? fn : "") : "")
      + (["tile", "button", "heading", "sensor", "custom:bubble-card"].includes(st) || "icon" in c ? `<div><span class="l">Symbol</span><div data-icon></div></div>` : "")
      + (st === "gauge" ? this._in("num:min", "Von", c.min, "number", "0") + this._in("num:max", "Bis", c.max, "number", "100") : "")
      + (st === "tile" ? this._tg("!hide_state", "Zustand anzeigen", !c.hide_state) + this._tg("vertical", "Symbol über dem Text", c.vertical) : "")
      + (st === "button" ? this._tg("~show_name", "Name anzeigen", c.show_name !== false) + this._tg("~show_icon", "Symbol anzeigen", c.show_icon !== false) + this._tg("show_state", "Zustand anzeigen", c.show_state) : "")
      + (pop ? "" : this._tap(c)) + this._place(p)
      + `<details data-det="ha"><summary>Alle Einstellungen dieser Karte</summary><div data-ha></div></details>`
      + (!inG && (typeof c.entity === "string" || Array.isArray(c.entities)) ? `<details><summary>Automatisch machen</summary><div class="nt" style="margin-bottom:10px">Diese Karte, genau so eingestellt, für alle Geräte verwenden, die zu einer Regel passen. Neue Geräte kommen dann von selbst dazu.</div>${this._b("auto", "auto-fix", "Automatisch machen")}</details>` : "")
      + `<details><summary>Als Text bearbeiten</summary><textarea id="d-json" aria-label="Karte als Text" spellcheck="false">${esc(JSON.stringify(c, null, 2))}</textarea><div class="rw" style="margin-top:8px">${this._b("json", "check", "Übernehmen")}</div><div class="nt" id="d-jerr">Format: JSON</div></details>`;
  }
  _pSec(i) {
    const s = this.conts[i], v = this.view; if (!s) return "";
    return this._head(`Abschnitt ${i + 1}`, `${asList(s.cards).length} Karten`) + (s.title !== undefined ? this._in("sectitle", "Titel", s.title) : "")
      + (asList(s.cards).some((c) => c.type === "heading") ? "" : this._b("sechead", "format-title", "Überschrift einfügen"))
      + this._sg("span", "Breite in Spalten", [...Array(Math.min(4, +v.max_columns || 4))].map((_, x) => [x + 1, x + 1]), +s.column_span || 1)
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
    return this._head("Karte hinzufügen", this.view.title || "") + `<div class="pk">${NEW_CARDS.map(([k, l, s, i]) => `<button data-d="new" data-v="${k}"><ha-icon icon="${i}"></ha-icon><span>${l}${s ? `<small>${s}</small>` : ""}</span></button>`).join("")}</div>
      <div class="rw">${this._b("sub", "content-copy", "Karte aus einem Dashboard …", 'data-v="dash"')}${this._b("sub", "dots-horizontal", "Andere Kartenart …", 'data-v="other"')}</div>`;
  }
  _pSub() {
    const k = this.sub, srch = (l) => `<div><label class="l" for="d-q">${l}</label><input id="d-q" value="${esc(this.q)}" placeholder="Teilwörter" autocomplete="off"></div>`;
    if (k === "copy") return this._head("Kopieren nach …", this.label(this.get(this.sel.p)), 1) + `<div class="pk">${this.pages.filter((p) => !p.view.link).map((p) => `<button data-d="cpto" data-path="${esc(p.view.path)}"><ha-icon icon="${esc(p.view.icon || "mdi:view-dashboard-outline")}"></ha-icon><span>${esc(p.view.title || p.view.path)}</span></button>`).join("")}</div>`;
    if (k === "ent" || k.startsWith("newent:")) return this._head("Gerät wählen", "", 1) + srch("Name, Raum oder ID suchen") + `<div class="pk" data-list="ent">${this._entList()}</div>`;
    if (k === "other") return this._head("Andere Kartenart", "", 1) + srch("Suchen") + `<div class="pk" data-list="other">${this._otherList()}</div>`;
    if (k === "dash") return this._head("Karte aus einem Dashboard", "", 1) + `<div><label class="l" for="d-ds">Dashboard</label><select id="d-ds"></select></div>` + srch("Seite, Kartentyp oder Gerät") + `<div class="pk" data-list="dash"><div class="nt">Lädt …</div></div>`;
    return "";
  }
  _match(t) { const x = lower(t); return lower(this.q).split(/\s+/).filter(Boolean).every((w) => x.includes(w)); }
  _entList() {
    const h = this.ed._hass, dom = this.sub === "newent:gauge" || this.sub === "newent:sensor" ? ["sensor", "number", "input_number"] : this.sub === "newent:toggle" ? ["switch", "light", "input_boolean", "fan", "automation", "cover", "climate"] : null;
    const l = Object.values(h.states).filter((s) => !dom || dom.includes(s.entity_id.split(".")[0])).map((s) => {
      const e = (h.entities || {})[s.entity_id] || {}, a = (h.areas || {})[e.area_id || ((h.devices || {})[e.device_id] || {}).area_id]; return { id: s.entity_id, n: s.attributes.friendly_name || s.entity_id, a: a ? a.name : "" };
    }).filter((x) => this._match(`${x.n} ${x.a} ${x.id}`)).sort((a, b) => a.n.localeCompare(b.n, "de"));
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
    const m = p.querySelector("[data-main]");
    if (m) {
      const { key, v } = this.page, ed = this.ed;
      ed._sel = m.dataset.main === "hpage" ? { kind: "hpage", key, v } : { kind: "hcard", key, v, sec: +this.sel.p.split("/")[0], c: +this.sel.p.split("/")[1] };
      m.append(ed._root.querySelector("#main"), ed._root.querySelector("#prev")); this._mainIn = true; ed._renderMain(); if (m.dataset.main !== "hpage") ed._renderPreview();
    }
    const ic = p.querySelector("[data-icon]"); if (ic) this._iconPicker(ic);
    if (this.sub === "dash") this._dashList();
    const q = p.querySelector("#d-q"); if (q && !this.ed._hass.kioskMode && matchMedia("(pointer:fine)").matches) q.focus();
    const d = p.querySelector("[data-det=ha]"); if (d) d.addEventListener("toggle", () => { if (d.open && !d._on) { d._on = true; this._haEditor(d.querySelector("[data-ha]"), this.sel.p); } });
  }
  _freeMain() { if (!this._mainIn) return; this._mainIn = false; const w = this.ed._root.querySelector(":scope>.wrap"), m = this.dz.querySelector("#main"), pv = this.dz.querySelector("#prev"); if (w && m) w.append(m, pv); }
  async _iconPicker(box) {
    const page = box.dataset.icon === "page", ref = page ? this.view : this.get(this.sel.p), put = (v) => { if (v) ref.icon = v; else delete ref.icon; this.changed("icon", false); if (page) this._tabs(); };
    if (!customElements.get("ha-icon-picker")) { box.innerHTML = `<input value="${esc(ref.icon || "")}" placeholder="mdi:home" aria-label="Symbol">`; box.firstChild.addEventListener("change", (e) => put(e.target.value.trim())); return; }
    const p = document.createElement("ha-icon-picker"); p.hass = this.ed._hass; p.value = ref.icon || ""; p.addEventListener("value-changed", (e) => { e.stopPropagation(); p.value = e.detail.value; put(e.detail.value); }); box.replaceChildren(p);
  }
  async _haEditor(box, p) {
    box.innerHTML = `<div class="nt">Editor lädt …</div>`; const ref = this.get(p);
    if (!customElements.get("hui-card-element-editor")) await this.ed._loadHaEditors();
    if (!box.isConnected) return;
    if (!customElements.get("hui-card-element-editor")) { box.innerHTML = `<div class="nt">Der Editor von Home Assistant ist hier nicht verfügbar. Nutze „Als Text bearbeiten“.</div>`; return; }
    const ed = document.createElement("hui-card-element-editor"), t0 = Date.now(); let cur = ref, first = true;
    ed.hass = this.ed._hass; ed.lovelace = { config: { views: [] }, editMode: true }; ed.value = clone(ref);
    ed.addEventListener("config-changed", (e) => {
      e.stopPropagation(); const conf = e.detail && e.detail.config, tidy = first && Date.now() - t0 < 1500; first = false;
      if (tidy || !conf || !conf.type) return; // HA räumt die Karte beim Öffnen auf – das ist keine Änderung des Benutzers
      const at = this.find(cur); if (!at) return; const [l, i] = this.split(at); cur = clone(conf); this.list(l)[i] = cur; this.changed("ha", false);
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
  _go(path) { this.path = path; this.sel = null; this.sub = null; this.open = ""; this.ask = false; this.render(); }
  insert(l, i, c) { const a = this.list(l); a.splice(i, 0, c); this.sub = null; this.q = ""; this.sel = { p: this.find(c) }; if (this.commit()) { if (l.includes("/")) this.open = l; this._stage(); this._select(this.find(c)); } }
  addNew(c) { this.insert(this.sel.add, this.list(this.sel.add).length, c); }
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
  newPath(base) { const have = new Set(this._paths().map((x) => x[0])); let p = base, n = 2; while (have.has(p)) p = `${base}-${n++}`; return p; }

  async _click(e) {
    const t = e.target.closest("[data-d],.shd"); if (!t || this._eat) return;
    if (t.classList.contains("shd")) { const p = t.parentElement.dataset.p; if (p) this._select(p); return; }
    const d = t.dataset, s = this.sel || {}, c = s.p ? this.get(s.p) : null, v = this.view;
    const setGrid = (k, x) => { c.grid_options = { ...(c.grid_options || {}), [k]: x }; this.changed(); };
    switch (d.d) {
      case "quit": if (this.ed._dirty) { this.ask = true; this._tabs(); this._$(".dstrip").scrollIntoView({ block: "center" }); } else this.leave(this.path); break;
      case "quit2": this.ed._cfg = clone(this.ed._norm); this.ed._dirty = false; this.hist = []; this.fut = []; this.ask = false; this.leave((this.pages.find((p) => p.view.path === this.path) || this.pages[0]).view.path); break;
      case "stay": this.ask = false; this._tabs(); break;
      case "undo": this._step(this.hist, this.fut); break;
      case "redo": this._step(this.fut, this.hist); break;
      case "save": if (this.ed._dirty) { t.disabled = true; t.textContent = "Speichere …"; this.ed._saveTo = absPath(this.cfg, this.path); await this.ed._save(); } else this.leave(this.path); break;
      case "classic": this.ed._sel = { kind: "hpage", key: this.page.key, v: this.page.v }; this.stop(); break;
      case "tab": this._go(d.path); break;
      case "page": this.sel = { page: 1 }; this.sub = null; this._mark(); this._panel(); break;
      case "close": this._close(); break;
      case "back": this.sub = null; this.q = ""; this._panel(); break;
      case "newpage": { const path = this.newPath("neue-seite"); this.cfg.views_after = [...asList(this.cfg.views_after), { title: "Neue Seite", path, type: "sections", max_columns: 2, sections: [{ type: "grid", cards: [] }] }]; this.commit(); this._go(path); this.sel = { page: 1 }; this._panel(); break; }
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
      case "dup": { const [l, i] = this.split(s.p); this.insert(l, i + 1, clone(c)); this.toast("Dupliziert. Die Kopie steht direkt daneben."); break; }
      case "del": { const [l, i] = this.split(s.p); this.list(l).splice(i, 1); this.sel = l.includes("/") ? { p: l } : null; this.changed(); this.toast("Entfernt. Mit dem Pfeil oben machst du das rückgängig."); break; }
      case "cpy": this.sub = "copy"; this._panel(); break;
      case "cpto": { const x = clone(c); this._go(d.path); if (Array.isArray(this.view.sections) && !this.view.sections.length) this.view.sections.push({ type: "grid", cards: [] }); this.insert("0", this.list("0").length, x); this.toast(`Kopiert. Du bist jetzt auf „${this.view.title || this.path}“.`); break; }
      case "ent": this.sub = "ent"; this._panel(); break;
      case "pickent": if (this.sub === "ent") { c.entity = d.v; this.sub = null; this.q = ""; this.changed(); } else { const k = this.sub.slice(7); this.addNew(k === "toggle" ? { type: "tile", entity: d.v, features: [{ type: "toggle" }], grid_options: { columns: 12, rows: 2 } } : k === "sensor" ? { type: "sensor", entity: d.v, graph: "line" } : { type: k, entity: d.v }); } break;
      case "json": { const er = this._$("#d-jerr"); try { const x = JSON.parse(this._$("#d-json").value); if (!x || !x.type) throw new Error("„type“ fehlt"); const [l, i] = this.split(s.p); this.list(l)[i] = x; this.changed(); this.toast("Übernommen."); } catch (err) { er.textContent = "Fehler: " + err.message; } break; }
      case "auto": { const [l, i] = this.split(s.p); this.list(l)[i] = this.ed._autoBlock(c); this.changed(); this.toast("Automatisch gemacht. Prüf jetzt die Regel und die Treffer."); break; }
      // Gruppen
      case "gsel": this.sel = { p: d.path }; this.sub = null; this._mark(); this._panel(); break;
      case "gopen": this.open = s.p; this._stage(); this._panel(); break;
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
    const [l, i] = this.split(p), a = this.list(l), c = a[i], j = i + n;
    if (j >= 0 && j < a.length) { a.splice(i, 1); a.splice(j, 0, c); }
    else { if (l.includes("/")) return; const b = this.conts[+l + n]; if (!b) return; b.cards = asList(b.cards); a.splice(i, 1); if (n > 0) b.cards.unshift(c); else b.cards.push(c); }
    this.sel = { p: this.find(c) }; this.changed();
  }
  _input(e) {
    const t = e.target, k = t.dataset.k, v = t.value;
    if (t.id === "d-q") { this.q = v; clearTimeout(this._qt); this._qt = setTimeout(() => { const b = this._$("[data-list]"); if (!b) return; if (b.dataset.list === "ent") b.innerHTML = this._entList(); else if (b.dataset.list === "other") b.innerHTML = this._otherList(); else this._dashList(this._du); }, 150); return; }
    if (!k || t.tagName === "SELECT") return; const c = this.sel && this.sel.p ? this.get(this.sel.p) : null, [a, b] = k.split(":");
    if (a === "name") { if (v) c[b] = v; else delete c[b]; } else if (a === "num") { if (v === "") delete c[b]; else c[b] = +v; }
    else if (a === "sectitle") this.conts[this.sel.s].title = v;
    else if (k === "page:title") this.view.title = v;
    else if (k === "page:path") return; // erst beim Verlassen des Feldes
    if (this.commit(k)) { clearTimeout(this._it); this._it = setTimeout(() => { this._stage(); if (a === "page") this._tabs(); }, 250); }
  }
  _change(e) {
    const t = e.target, k = t.dataset.k, v = t.value, c = this.sel && this.sel.p ? this.get(this.sel.p) : null;
    if (t.id === "d-ds") { this._dashList(v); return; }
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
    if (e.button) return; const rs = e.target.closest("[data-rs]"), grip = e.target.closest("[data-grip]"); let el = e.target.closest(".cell[data-p]");
    if (!el || (!rs && !grip && (e.pointerType !== "mouse" || !e.target.classList.contains("shd")))) return;
    const p = el.dataset.p, c = this.get(p), x0 = e.clientX, y0 = e.clientY, r = el.getBoundingClientRect(); let on = false, gh, mk, to = null;
    const eat = () => { this._eat = true; setTimeout(() => { this._eat = false; }, 60); };
    const listen = (m, u, x) => { const o = [["pointermove", m], ["pointerup", u], ["pointercancel", x]]; o.forEach(([n, f]) => window.addEventListener(n, f)); return () => o.forEach(([n, f]) => window.removeEventListener(n, f)); };
    if (rs) {
      e.preventDefault(); const g = el.parentElement, span = +getComputedStyle(g).getPropertyValue("--span") || 1, cw = (g.clientWidth + 8) / (12 * span), o = this.opts(c, el.querySelector(":scope>hui-card")), wasW = o.columns === "full" ? 12 * span : o.columns; let w = wasW, h = o.rows; const lab = document.createElement("span"); lab.className = "szl";
      const off = listen((v) => {
        on = true; w = Math.max(o.min_columns || 1, Math.min(o.max_columns || 12 * span, 12 * span, Math.round((r.width + v.clientX - x0 + 8) / cw)));
        const hh = Math.max(o.min_rows || 1, Math.min(o.max_rows || 12, Math.round((r.height + v.clientY - y0 + 8) / 64))); h = o.rows === "auto" && Math.abs(v.clientY - y0) < 24 ? "auto" : hh;
        el.classList.remove("full"); el.classList.toggle("fit", h !== "auto"); el.style.setProperty("--c", w); el.style.setProperty("--r", h === "auto" ? 1 : h); lab.textContent = `${w} × ${h}`; el.append(lab);
      }, () => { off(); lab.remove(); if (!on) return; eat(); if (w === wasW && h === o.rows) { this._size(el); return; } c.grid_options = { ...(c.grid_options || {}), ...(w !== wasW ? { columns: w } : {}), ...(h !== o.rows ? { rows: h } : {}) }; this.changed(); }, () => { off(); lab.remove(); this._size(el); });
      return;
    }
    const end = (ok) => {
      off(); if (gh) gh.remove(); if (mk) mk.remove(); el.classList.remove("drag"); if (!on) return; eat(); if (!ok || !to) return;
      const [l, i] = this.split(p), src = this.list(l), dst = this.list(to.l), ref = to.i === null ? null : dst[to.i]; if (ref === c) return;
      src.splice(i, 1); const at = ref ? dst.indexOf(ref) : dst.length; dst.splice(at < 0 ? dst.length : at, 0, c);
      if (this.commit()) { const np = this.find(c); this.open = np.split("/").length > 2 ? this.split(np)[0] : ""; this.sel = { p: np }; this.sub = null; this._stage(); this._panel(); this._show(); }
    };
    const off = listen((v) => {
      if (!on) {
        if (Math.hypot(v.clientX - x0, v.clientY - y0) < 7) return; on = true; gh = document.createElement("div"); gh.className = "ghost"; gh.textContent = this.label(c); gh.style.width = Math.min(r.width, 260) + "px"; gh.style.height = Math.min(r.height, 72) + "px";
        mk = document.createElement("div"); mk.className = "mark"; this.dz.append(gh, mk); el.classList.add("drag");
      }
      gh.style.left = v.clientX - Math.min(r.width, 260) / 2 + "px"; gh.style.top = v.clientY - 24 + "px";
      if (v.clientY < 130) window.scrollBy(0, -12); else if (v.clientY > innerHeight - 70) window.scrollBy(0, 12);
      const u = this.ed.shadowRoot.elementFromPoint(v.clientX, v.clientY); to = null; mk.style.display = "none"; if (!u || !u.closest) return;
      const box = u.closest("[data-l]"); let over = u.closest(".cell[data-p]"); if (!box || !this.dz.contains(box) || box === el || el.contains(box)) return; // nie in sich selbst
      if (over && over.contains(box)) over = null; if (over === el) return; const add = box.querySelector(":scope>.dadd"), l = box.dataset.l;
      let b, x, y, w = 4, hh;
      if (over) {
        b = over.getBoundingClientRect(); const wide = b.width > box.clientWidth * 0.9, after = wide ? v.clientY > b.top + b.height / 2 : v.clientX > b.left + b.width / 2, i = this.split(over.dataset.p)[1] + (after ? 1 : 0);
        to = { l, i: i < this.list(l).length ? i : null }; if (wide) { x = b.left; w = b.width; hh = 4; y = after ? b.bottom + 2 : b.top - 6; } else { x = after ? b.right + 2 : b.left - 6; y = b.top; hh = b.height; }
      } else { b = (add || box).getBoundingClientRect(); to = { l, i: null }; x = add ? b.left - 6 : b.left; y = add ? b.top : b.bottom; w = add ? 4 : b.width; hh = add ? b.height : 4; }
      Object.assign(mk.style, { display: "block", left: x + "px", top: y + "px", width: w + "px", height: hh + "px" });
    }, () => end(true), () => end(false));
  }
}

/** Runder Knopf „Gestalten“ auf festen Seiten – nur für Admins (das Dashboard wird je Benutzer erzeugt). */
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
window.HomeCockpit = { VERSION, explain: explainAll, slug, DEFAULT_ROOM, makeTemplate, fillPlaceholders };

console.info(`%c HOME COCKPIT %c ${VERSION} `, "background:#0b5cad;color:#fff;font-weight:700", "background:#e3eefa;color:#0b5cad");
