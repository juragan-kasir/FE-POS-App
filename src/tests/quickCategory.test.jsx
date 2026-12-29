import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import { useForm } from "react-hook-form";
import { Form } from "@/components/ui/form";
import ProductInfoStep from "@/page/product/ProductInfoStep";
import { addCategory } from "@/services/category";
import { canAccess } from "@/utils/permission";

let mockUser;
jest.mock("react-router-dom", () => ({ useNavigate: () => jest.fn() }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (k) => k }) }));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock("react-cookie", () => ({ useCookies: () => [{ user: mockUser }] }));
jest.mock("@/services/category", () => ({ addCategory: jest.fn() }));
jest.mock("@/utils/permission", () => ({ canAccess: jest.fn(() => true) }));

let form;
const Harness = (props) => {
  form = useForm({ defaultValues: { nameProduct: "Es Teh", category: "", tipeProduk: "menu" } });
  return (
    <Form {...form}>
      <ProductInfoStep form={form} categories={[]} onOptionalOpenChange={() => {}} {...props} />
    </Form>
  );
};
const show = (props) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Harness noCategories categoryStores={["7"]} {...props} />
    </QueryClientProvider>
  );

beforeEach(() => {
  mockUser = { roleType: "admin", store: "7" };
  canAccess.mockReturnValue(true);
  addCategory.mockReset().mockResolvedValue({ data: { id: 31 } });
});

test("outlet tanpa kategori: kategori pertama dibuat di form dan langsung terpilih", async () => {
  show();
  expect(screen.getByText("page.product.form.categoryEmpty")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("page.product.form.categoryNewName"), {
    target: { value: " Minuman " }
  });
  fireEvent.click(screen.getByRole("button", { name: "page.product.form.categoryAdd" }));
  await waitFor(() => expect(form.getValues("category")).toBe("31"));
  const sent = Object.fromEntries(addCategory.mock.calls[0][0].entries());
  expect(sent).toEqual({ name: "Minuman", status: "active", store: '["7"]' });
  expect(form.getValues("nameProduct")).toBe("Es Teh");
});

test("tanpa hak tambah kategori: diarahkan ke pemilik atau admin", () => {
  mockUser = { roleType: "kasir", store: "7" };
  show();
  expect(screen.getByText("page.product.form.categoryEmptyAsk")).toBeInTheDocument();
  expect(screen.queryByLabelText("page.product.form.categoryNewName")).not.toBeInTheDocument();
});

test("outlet yang punya kategori tetap memakai daftar pilihan", () => {
  show({ noCategories: false, categories: [{ id: 1, name: "Makanan" }] });
  expect(screen.getByText("page.product.form.categoryPlaceholder")).toBeInTheDocument();
  expect(screen.queryByText("page.product.form.categoryEmpty")).not.toBeInTheDocument();
});
