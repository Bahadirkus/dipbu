/* Yüz nakli (api/yuz-nakil.js) toplu: stdin [{ a: avatar.jpg, o: çıktı.jpg, c: sonuç.jpg }] → stdout [{ ok, v, s, dx, dy }] */
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { pathToFileURL } from "node:url";
const d = fs.mkdtempSync(path.join(os.tmpdir(), "nakil-")); fs.writeFileSync(d + "/package.json", '{"type":"module"}');
for (const f of ["jpeg.js", "avatar-iz.js", "yuz-nakil.js"]) fs.copyFileSync(path.join(import.meta.dirname, "../../api", f), path.join(d, f));
const { yuzNakli } = await import(pathToFileURL(d + "/yuz-nakil.js").href);
process.stdout.write(JSON.stringify(JSON.parse(fs.readFileSync(0, "utf8")).map(x => { const { veri, r } = yuzNakli(new Uint8Array(fs.readFileSync(x.a)), new Uint8Array(fs.readFileSync(x.o))); fs.writeFileSync(x.c, veri); return r; })));
