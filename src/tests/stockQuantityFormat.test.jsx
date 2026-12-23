import fs from "fs";
import path from "path";
import {
  getDocumentSpecForGoodsRequest,
  getDocumentSpecForStockOpname
} from "../components/document/documentMappers";

const t = (k) => k;

test("printed documents show 0 and 12,5, not the raw database text", () => {
  const request = getDocumentSpecForGoodsRequest(
    {
      items: [
        { productName: "A", qty: "0.0000" },
        { productName: "B", qty: "12.5000" }
      ]
    },
    t
  );
  expect(request.rows.map((r) => r.qty)).toEqual(["0", "12,5"]);

  const opname = getDocumentSpecForStockOpname(
    {
      items: [{ stokAkhirJumlah: "25.0000", stokFisikJumlah: null, selisihJumlah: "-3.0000" }]
    },
    t
  );
  expect(opname.rows[0]).toMatchObject({ stokAkhir: "25", stokFisik: "-", selisih: "-3" });
});

// Quantities are DECIMAL(10,4): the API sends "0.0000", which is also truthy,
// so `{item.stock || 0}` prints it as is. Every page has to format them.
test("no page prints a quantity straight from the API", () => {
  const root = path.resolve("src");
  const files = fs
    .readdirSync(root, { recursive: true })
    .map(String)
    .filter((f) => f.endsWith(".jsx") && /^(page|components)\//.test(f));
  expect(files.length).toBeGreaterThan(200);
  const raw =
    /(^|[^=$\w])\{[\w.?]+\.(stock|minStock|qty|quantity|totalQuantity|receivedQuantity|\w+Jumlah)( *(\?\?|\|\|) *[^{}()]+)?\}/;
  const found = files.flatMap((f) =>
    fs
      .readFileSync(path.join(root, f), "utf8")
      .split("\n")
      .flatMap((line, i) => (raw.test(line) ? [`${f}:${i + 1} ${line.trim()}`] : []))
  );
  expect(found).toEqual([]);
});
