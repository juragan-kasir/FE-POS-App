import { readFileSync } from "fs";

const css = readFileSync("src/index.css", "utf8");

describe("token warna v2 (UI-02)", () => {
  it("memakai nilai destructive baru untuk terang dan gelap", () => {
    expect(css).toMatch(/--destructive:\s*0 72% 51%/);
    expect(css).toMatch(/--destructive:\s*0 63% 45%/);
  });

  it.each(["success", "warning", "info"])("mendefinisikan --%s dan --%s-foreground", (name) => {
    expect(css).toMatch(new RegExp(`--${name}:\\s*[\\d.]+ [\\d.]+% [\\d.]+%`));
    expect(css).toMatch(new RegExp(`--${name}-foreground:`));
  });
});
