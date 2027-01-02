import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { authRoutes } from "@/routes/auth.routes";
import { consumePasswordLink } from "@/services/auth";
import { isSessionExemptPath } from "@/services/session";
import idTexts from "../../public/locales/id/translation.json";

// CON-9A: the one-time link opens without a login.
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key) => mockTexts()[key] ?? key, i18n: { language: "id" } })
}));
const mockTexts = () => idTexts;
jest.mock("@/services/auth", () => ({ consumePasswordLink: jest.fn() }));
jest.mock("@/page/landing", () => () => null);
jest.mock("@/page/auth/login", () => {
  const Login = () => <p>halaman login</p>;
  return Login;
});
jest.mock("@/page/auth/register", () => () => null);
jest.mock("@/page/auth/reset-password", () => () => null);
jest.mock("@/page/privacy", () => () => null);

const open = (search = "?token=abc123") => {
  window.history.pushState({}, "", `/set-password${search}`);
  render(
    <MemoryRouter initialEntries={["/set-password"]}>
      <React.Suspense fallback={null}>
        <Routes>
          {authRoutes}
          <Route path="*" element={null} />
        </Routes>
      </React.Suspense>
    </MemoryRouter>
  );
};
const fill = async (password, confirm = password) => {
  fireEvent.change(await screen.findByLabelText("Kata sandi baru"), {
    target: { value: password }
  });
  fireEvent.change(screen.getByLabelText("Ulangi kata sandi"), { target: { value: confirm } });
  fireEvent.click(screen.getByRole("button", { name: "Simpan kata sandi" }));
};
const refuse = (data) => consumePasswordLink.mockRejectedValue({ response: { data } });

beforeEach(() => {
  jest.clearAllMocks();
  sessionStorage.clear();
});

test("saves the password without a login, then offers Masuk", async () => {
  consumePasswordLink.mockResolvedValue({ success: true });
  open();
  await fill("warung-2026");
  expect(await screen.findByRole("heading", { name: "Kata sandi tersimpan" })).toBeInTheDocument();
  expect(consumePasswordLink).toHaveBeenCalledWith({
    token: "abc123",
    newPassword: "warung-2026"
  });
  expect(window.location.search).toBe("");
  expect(sessionStorage).toHaveLength(0);
  fireEvent.click(screen.getByRole("button", { name: "Masuk" }));
  expect(await screen.findByText("halaman login")).toBeInTheDocument();
});

test("too short or not equal: nothing is sent", async () => {
  open();
  await fill("pendek", "beda");
  expect(screen.getAllByRole("alert")).toHaveLength(2);
  expect(consumePasswordLink).not.toHaveBeenCalled();
});

test("a used or expired link asks for a new one", async () => {
  refuse({ code: "TOKEN_INVALID" });
  open();
  await fill("warung-2026");
  expect(await screen.findByText("Minta link baru ke Juragan Kasir.")).toBeInTheDocument();
});

test("opened without a token: same screen, no form", async () => {
  open("");
  expect(
    await screen.findByRole("heading", { name: "Link sudah tidak berlaku" })
  ).toBeInTheDocument();
  expect(screen.queryByLabelText("Kata sandi baru")).toBeNull();
});

test("a refused password keeps the form; no connection has its own message", async () => {
  refuse({ code: "VALIDATION_FAILED", message: "Password tidak boleh sama dengan username" });
  open();
  await fill("owner_warung");
  await waitFor(() =>
    expect(screen.getByRole("alert")).toHaveTextContent("Password tidak boleh sama dengan username")
  );
  consumePasswordLink.mockRejectedValue(new Error("Network Error"));
  fireEvent.click(screen.getByRole("button", { name: "Simpan kata sandi" }));
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Periksa koneksi"));
});

test("a 401 elsewhere never throws the visitor off this page", () => {
  expect(isSessionExemptPath("/set-password")).toBe(true);
});
