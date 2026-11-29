/* global __dirname */
import fs from "fs";
import path from "path";

const SRC = path.resolve(__dirname, "..");

const read = (rel) => fs.readFileSync(path.join(SRC, rel), "utf8");

// Kontrak header bersama (juragan-kasir header spec v2). App TSX menguji hal yang
// sama lewat render; di sini diperiksa dari sumber karena slot tersebar di beberapa
// komponen (StoreSelector, UserDropdown, FullscreenButton, FontSizeButton).
test("AppHeader kontrak: kelas bar, urutan slot, aria-label sesuai spesifikasi bersama", () => {
  const header = read("components/layout/Header.jsx");
  const main = header.slice(header.indexOf("const Header = ("));

  expect(header).toContain(
    '"sticky top-0 z-40 flex h-16 shrink-0 items-center gap-3 border-b bg-card/95 px-4 backdrop-blur lg:px-6 print:hidden"'
  );

  // Urutan render di <Header>: menu → outlet (StoreSelector) → mode → setup → extra
  // → fullscreen → fontsize → theme → user (UserDropdown) paling kanan.
  // Tidak ada tombol keluar di header: keluar lewat menu user & sidebar bawah.
  const order = [
    'data-slot="menu"',
    "<StoreSelector",
    'data-slot="mode"',
    "<SetupProgressButton",
    'data-slot="extra"',
    "<FullscreenButton",
    "<FontSizeButton",
    'data-slot="theme"',
    "<UserDropdown"
  ].map((needle) => {
    const index = main.indexOf(needle);
    expect(index).toBeGreaterThan(-1);
    return index;
  });
  expect([...order].sort((a, b) => a - b)).toEqual(order);
  expect(main.slice(main.indexOf("<UserDropdown")).match(/<button|data-slot=/g)).toBeNull();
  expect(header).not.toContain('data-slot="signout"');
  expect(header).not.toContain("HeaderSignOut");

  // Slot yang dirender komponen anak.
  expect(header.match(/data-slot="outlet"/g).length).toBeGreaterThanOrEqual(2);
  expect(header).toContain('data-slot="user"');
  expect(read("components/ui/FullscreenButton.jsx")).toContain('data-slot="fullscreen"');
  expect(read("components/ui/FontSizeButton.jsx")).toContain('data-slot="fontsize"');
  expect(read("components/ui/ModeBadge.jsx")).toContain("data-variant");

  // Tombol ikon 36 px, menu 44 px + aria-expanded, aria-label.
  expect(main).toMatch(/aria-label=\{t\("header.toggleTheme"\)\}/);
  expect(main).toMatch(/aria-expanded=\{menuOpen\}/);
  expect(main).toMatch(/h-11 w-11/);
  expect(main).toContain('data-tour="header-search"');
});

test("shell memakai scroll dokumen supaya setiap halaman bisa di-scroll", () => {
  const layout = read("components/layout/DashboardLayout.jsx");
  expect(layout).toContain('className="min-h-screen bg-background"');
  expect(layout).not.toMatch(/h-screen overflow-hidden bg-background/);
});

test("menu user & sidebar memakai konfirmasi keluar yang sama", () => {
  expect(read("components/layout/Header.jsx")).toContain("<SignOutConfirm");
  expect(read("components/layout/Sidebar.jsx")).toContain("<SignOutConfirm");
});

test("keluar menawarkan Tutup shift dulu saat kas masih terbuka", () => {
  const signOut = read("components/layout/SignOutConfirm.jsx");
  expect(signOut).toContain('["cash-register-current", activeStoreId]');
  expect(signOut).toMatch(/secondaryText=\{\s*shiftOpen/);
  expect(signOut).toContain("CASH_REGISTER_PATHS.current");
});
