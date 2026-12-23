import { normalizePayload } from "@/lib/payload-normalizer";
import { canAccess } from "@/utils/permission";

// Whoever may approve expenses does not wait for their own approval, so what
// an owner records counts in the totals at once. A cashier's stays pending; the
// server still has the last word (approval threshold of the outlet).
export const canApproveExpense = (user) =>
  user?.roleType !== "kasir" && canAccess(user, "/expense", "edit");

export const newExpenseStatus = (user) => (canApproveExpense(user) ? "approved" : "pending");

// Editing keeps an approved expense approved for an approver, but never
// approves a pending one on the side.
export const editedExpenseStatus = (user, current) =>
  current === "approved" && canApproveExpense(user) ? "approved" : "pending";

export const buildSalaryExpensePayloads = ({ base, values, selectedSalaryEmps, salaryOf }) =>
  selectedSalaryEmps.map((emp) =>
    normalizePayload(
      {
        ...base,
        description: `Gaji ${emp.fullName || ""}`,
        amount: salaryOf(emp),
        payee: emp.fullName || "",
        employeeId: String(emp.id),
        categoryId: values.categoryId
      },
      { isFormData: false }
    )
  );

export const buildSingleExpensePayload = ({ base, values }) =>
  normalizePayload(
    {
      ...base,
      categoryId: values.categoryId,
      description: values.description,
      amount: values.amount,
      payee: values.payee || "",
      employeeId: values.employeeId || "",
      notes: values.notes || ""
    },
    { isFormData: false }
  );

export const createExpenses = ({ payloads, bulkCreate, singleCreate }) =>
  payloads.length > 1 ? bulkCreate(payloads) : singleCreate(payloads[0]);
