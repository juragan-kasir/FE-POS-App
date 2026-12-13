import { readFileSync } from "fs";

const css = readFileSync("src/index.css", "utf8");

function parseBlock(selector) {
  const at = css.indexOf(selector);
  if (at < 0) throw new Error(`blok ${selector} tidak ada di index.css`);
  const open = css.indexOf("{", at);
  const close = css.indexOf("}", open);
  const body = css.slice(open + 1, close);
  const out = {};
  const re = /--([a-z-]+):\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%\s*;/g;
  let m;
  while ((m = re.exec(body))) {
    out[m[1]] = [Number(m[2]), Number(m[3]), Number(m[4])];
  }
  return out;
}

function token(block, name) {
  if (!block[name]) throw new Error(`--${name} tidak ada di blok CSS`);
  return block[name];
}

function hslToRgb([h, s, l]) {
  h /= 360;
  s /= 100;
  l /= 100;
  if (s === 0) return [l, l, l];
  const hue2rgb = (p, q, t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [hue2rgb(p, q, h + 1 / 3), hue2rgb(p, q, h), hue2rgb(p, q, h - 1 / 3)];
}

function luminance(rgb) {
  const f = (c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
}

function contrast(a, b) {
  const la = luminance(hslToRgb(a));
  const lb = luminance(hslToRgb(b));
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function contrastRgb(a, b) {
  const la = luminance(hslToRgb(a));
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

// tint token 10% di atas kartu (badge bg-<status>/10 text-<status>).
function tintOverCard(tok, card, amount = 0.1) {
  const t = hslToRgb(tok);
  const c = hslToRgb(card);
  return [
    t[0] * amount + c[0] * (1 - amount),
    t[1] * amount + c[1] * (1 - amount),
    t[2] * amount + c[2] * (1 - amount)
  ];
}

const light = parseBlock(":root");
const dark = parseBlock(".dark");
const statuses = ["destructive", "success", "warning", "info"];

describe("token warna v2 (UI-02 + E-26 kontras AA)", () => {
  for (const [themeName, block] of [
    ["terang", light],
    ["gelap", dark]
  ]) {
    it(`${themeName}: 4 token status + foreground ada`, () => {
      for (const name of statuses) {
        expect(token(block, name)).toBeDefined();
        expect(token(block, `${name}-foreground`)).toBeDefined();
      }
      expect(token(block, "card")).toBeDefined();
    });

    for (const name of statuses) {
      it(`${themeName}: ${name} ≥ 4.5:1 di kartu, tint 10%, dan foreground solid`, () => {
        const tok = token(block, name);
        const fg = token(block, `${name}-foreground`);
        const card = token(block, "card");
        const onCard = contrast(tok, card);
        const onTint = contrastRgb(tok, tintOverCard(tok, card));
        const fgOnSolid = contrast(fg, tok);
        expect(onCard).toBeGreaterThanOrEqual(4.5);
        expect(onTint).toBeGreaterThanOrEqual(4.5);
        expect(fgOnSolid).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});
