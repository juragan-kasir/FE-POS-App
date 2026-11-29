/* global __dirname */
import fs from "fs";
import path from "path";

const SRC = path.resolve(__dirname, "..");

const read = (rel) => fs.readFileSync(path.join(SRC, rel), "utf8");

test("AppHeader kontrak: slot order, kelas bar, aria-label sesuai spesifikasi bersama", () => {
  const header = read("components/layout/Header.jsx");

  expect(header).toMatch(/sticky top-0 z-40 h-16 bg-card\/95/);
  expect(header).toMatch(/border-b border-border/);
  expect(header).toMatch(/backdrop-blur/);

  expect(header).toContain('data-slot="menu"');
  expect(header).toContain('data-slot="outlet"');
  expect(header).toContain('data-slot="mode"');
  expect(header).toContain('data-slot="user"');
  expect(header).toContain('data-slot="extra"');
  expect(header).toContain('data-slot="theme"');
  expect(header).toContain('data-tour="header-search"');

  expect(header).toMatch(/aria-label=\{t\("header.openMenu"\)\}/);
  expect(header).toMatch(/aria-label=\{t\("header.toggleTheme"\)\}/);

  expect(read("components/layout/HeaderSignOut.jsx")).toContain('data-slot="signout"');
  expect(read("components/ui/FullscreenButton.jsx")).toContain('data-slot="fullscreen"');
  expect(read("components/ui/FontSizeButton.jsx")).toContain('data-slot="fontsize"');
  expect(read("components/ui/ModeBadge.jsx")).toContain("data-variant");
});
