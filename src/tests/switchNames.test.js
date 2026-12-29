import fs from "fs";
import path from "path";

const files = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) => {
    const at = path.join(dir, f.name);
    if (f.isDirectory()) return f.name === "tests" ? [] : files(at);
    return f.name.endsWith(".jsx") ? [at] : [];
  });

// A switch has no text of its own: without a name a screen reader only says "switch, on".
test("every Switch in the app has a name", () => {
  const unnamed = files(path.resolve("src")).flatMap((file) => {
    if (file.endsWith("components/ui/switch.jsx")) return [];
    const code = fs.readFileSync(file, "utf8");
    return [...code.matchAll(/<Switch(?=\s)/g)]
      .filter(({ index }) => {
        const tag = code.slice(index, code.indexOf("/>", index));
        const before = code.slice(0, index);
        const linked =
          /<FormControl>\s*$/.test(before) ||
          before.lastIndexOf("<label") > before.lastIndexOf("</label>");
        return !linked && !/aria-label|\bid=/.test(tag);
      })
      .map(({ index }) => `${path.basename(file)}:${code.slice(0, index).split("\n").length}`);
  });
  expect(unnamed).toEqual([]);
});

test("the tick boxes of a table say what they select", () => {
  const code = fs.readFileSync(path.resolve("src/components/ui/DataTable.jsx"), "utf8");
  const boxes = [...code.matchAll(/<Checkbox[\s\S]*?\/>/g)].map(([tag]) => tag);
  expect(boxes).toHaveLength(2);
  boxes.forEach((tag) => expect(tag).toMatch(/aria-label=/));
});
