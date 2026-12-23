import fs from "fs";

// index.html allows both schemes, so without these rules a dark-mode device
// draws dark radios and date pickers on the light theme.
const css = fs.readFileSync("src/index.css", "utf8");

test("native controls follow the app theme, not the device", () => {
  expect(css).toMatch(/:root \{\s*color-scheme: light;/);
  expect(css).toMatch(/\.dark \{\s*color-scheme: dark;/);
});
