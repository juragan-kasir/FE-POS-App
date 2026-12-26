/* global __dirname */
import fs from "fs";
import path from "path";

const PAGES = path.join(__dirname, "../page");
const walk = (dir) =>
  fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));

// Dialog content, not a page of its own.
const NOT_A_PAGE = ["AddRoundNotice.jsx"];
// These pages render their save row from a shared component.
const SHARED_ROW = /<(PoActionBar|PromoActionBar)\b/;

const forms = walk(PAGES).filter(
  (f) => /[\\/](Add|Edit|Create)[A-Z]\w*\.jsx$/.test(f) && !NOT_A_PAGE.includes(path.basename(f))
);

describe("save row of the add/edit forms", () => {
  test("finds the forms", () => expect(forms.length).toBeGreaterThan(50));

  test.each(forms.map((f) => [path.relative(PAGES, f), f]))("%s keeps Save on screen", (_, f) => {
    const source = fs.readFileSync(f, "utf8");
    expect(source.includes("form-actions") || SHARED_ROW.test(source)).toBe(true);
  });

  test("no page room under the save row, so the chat button never covers Save", () => {
    const css = fs.readFileSync(path.join(__dirname, "../index.css"), "utf8");
    expect(css).toMatch(/main:has\(\.form-actions\) \{\s*padding-bottom: 1rem;/);
  });

  test("the class is sticky", () => {
    const css = fs.readFileSync(path.join(__dirname, "../index.css"), "utf8");
    expect(css).toMatch(/\.form-actions \{\s*@apply sticky bottom-0/);
  });
});
