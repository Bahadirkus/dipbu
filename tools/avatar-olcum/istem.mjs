/* api/avatar.js ve api/manken.js'deki gerçek istemleri dışarı verir (Cloudflare modülleri olmadan). stdin: [{f, a:[...]}] → stdout: [sonuç] */
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { pathToFileURL } from "node:url";
const api = path.join(import.meta.dirname, "../../api"), d = fs.mkdtempSync(path.join(os.tmpdir(), "istem-"));
const yukle = async ad => { let t = fs.readFileSync(ad === "manken.js" && process.env.MANKEN ? process.env.MANKEN : path.join(api, ad), "utf8").replace(/^import .*$/gm, ""); const y = path.join(d, ad.replace(".js", ".mjs")); fs.writeFileSync(y, "class DurableObject {}\nimport { acikGiysi } from " + JSON.stringify(pathToFileURL(path.join(api, "uygunsuz.js")).href) + ";\n" + t + (ad === "avatar.js" && !/export const KENDINDE_EK/.test(t) ? "\nexport { KENDINDE_EK };" : "")); return import(pathToFileURL(y).href); };
const A = await yukle("avatar.js"), M = await yukle("manken.js"), F = Object.assign({}, A, M);
if (process.env.AYAR && M.AYAR) Object.assign(M.AYAR, JSON.parse(process.env.AYAR));
const L = JSON.parse(fs.readFileSync(0, "utf8"));
process.stdout.write(JSON.stringify(L.map(({ f, a }) => f === "kombin" ? (i => { const P = M.panolar(i.urunler); return { P, istem: M.istem(i.cins, P) + " " + (A.KENDINDE_EK || ""), yalin: M.istem(i.cins, P), yy: M.yuzYeri(P), ek: A.KENDINDE_EK }; })(M.mankenIstek(a[0], [], 0)) : F[f](...a))));
