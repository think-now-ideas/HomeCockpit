// Prüft: Version in der Datei, in der Kopfzeile und im CHANGELOG ist dieselbe. Aufruf: node tests/version.mjs
import { readFileSync } from "node:fs";

const js = readFileSync(new URL("../dist/home-cockpit-strategy.js", import.meta.url), "utf8");
const log = readFileSync(new URL("../CHANGELOG.md", import.meta.url), "utf8");
const version = (js.match(/^const VERSION = "(\d+(?:\.\d+){2,3})";$/m) || [])[1];
const head = (js.match(/^ \* Version (\S+) · Stand \d{2}\.\d{2}\.\d{4}$/m) || [])[1];
const first = (log.match(/^## (\S+)( – \d{2}\.\d{2}\.\d{4})?$/m) || [])[1];
const errors = [];
if (!version) errors.push("const VERSION fehlt oder hat ein falsches Format");
if (head !== version) errors.push(`Kopfzeile nennt ${head}, const VERSION ist ${version}`);
if (first !== version) errors.push(`Oberster CHANGELOG-Abschnitt ist ${first}, const VERSION ist ${version}`);
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
console.log(`Version ${version}: überall gleich`);
