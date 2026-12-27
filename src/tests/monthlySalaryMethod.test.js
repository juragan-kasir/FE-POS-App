import { readFileSync } from "fs";
import id from "../../public/locales/id/translation.json";

// Paying salaries used to be saved as drawer cash without asking, which took
// the whole payroll out of the open shift.
test("monthly pay asks where the money comes from and does not default to the drawer", () => {
  const source = readFileSync("src/page/expense/ExpenseList.jsx", "utf8");
  expect(source).toContain('useState("bank")');
  expect(source).toContain("paymentMethod: salaryMethod");
  expect(id["page.expense.list.salaryMethods.cash"]).toMatch(/laci/);
});
