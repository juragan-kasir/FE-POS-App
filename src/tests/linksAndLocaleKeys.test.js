import fs from "fs";
import path from "path";
import { SETUP_STEPS } from "@/lib/setup-progress";

const root = path.resolve(".");
const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === "tests" || e.name === "__tests__" ? [] : walk(p);
    return /\.jsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [p] : [];
  });
const sources = walk(path.join(root, "src")).map((f) => fs.readFileSync(f, "utf8"));

const flatten = (obj, prefix = "") =>
  Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" ? flatten(v, `${prefix}${k}.`) : [`${prefix}${k}`]
  );

describe("tautan dan teks terjemahan", () => {
  test("setiap langkah 'Mulai di sini' membuka halaman yang ada", () => {
    const routes = new Set(
      sources.flatMap((s) => [...s.matchAll(/path="(\/[^"]*)"/g)].map((m) => m[1]))
    );
    expect(SETUP_STEPS.map((s) => s.to).filter((to) => !routes.has(to))).toEqual([]);
  });

  // t("kunci", "teks Indonesia") tanpa kunci di kamus = pengguna English
  // melihat teks Indonesia.
  test.each(["public/locales/id/translation.json", "public/locales/en/translation.json"])(
    "%s memuat semua kunci yang dipakai dengan teks cadangan",
    (file) => {
      const keys = flatten(JSON.parse(fs.readFileSync(path.join(root, file), "utf8")));
      const known = new Set(keys);
      const used = new Set(
        sources.flatMap((s) =>
          [...s.matchAll(/\bt\(\s*"([\w-]+(?:\.[\w-]+)+)",\s*(?:"|\{\s*defaultValue)/g)].map(
            (m) => m[1]
          )
        )
      );
      const missing = [...used].filter((k) => !known.has(k) && !known.has(`${k}_other`));
      expect(missing).toEqual([]);
    }
  );
});
