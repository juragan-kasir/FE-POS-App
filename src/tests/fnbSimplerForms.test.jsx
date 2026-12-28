/* global __dirname:readonly */
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import fs from "fs";
import path from "path";
import { employeeSchema, withoutEmpty } from "@/page/employee/employeeForm";
import AddMember from "@/page/member/AddMember";
import { addMember } from "@/services/member";
import { z } from "zod";
import { announceFormErrors } from "@/utils/announceFormErrors";
import { toast } from "sonner";
import { setFriendlyZodErrors } from "@/lib/validation";
import HelpMenu from "@/components/layout/HelpMenu";
import { FAQ_CHAT_OPEN, GUIDE_OPEN } from "@/constants/help";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (k) => k }) }));

jest.mock("react-cookie", () => ({
  useCookies: () => [{ user: { id: 1, roleType: "super_admin" } }, jest.fn()]
}));
jest.mock("@/services/member", () => ({ addMember: jest.fn(() => Promise.resolve({})) }));
jest.mock("@/services/member-tier", () => ({
  getAllMemberTier: jest.fn(() => Promise.resolve({ data: [] }))
}));

const read = (rel) => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");
const blank = {
  fullName: "Rina",
  userName: "rina",
  password: "rahasia1",
  email: "",
  phoneNumber: "",
  placeOfBirth: "",
  address: "",
  gender: "",
  dateOfBirth: "",
  employeeId: "",
  salaryAmount: "",
  isActive: true
};
const parse = (values, passwordRequired = true) =>
  employeeSchema((k) => k, { passwordRequired, messages: "m" }).safeParse(values);
const failed = (result) => (result.success ? [] : result.error.errors.map((e) => e.path[0]));

describe("employee form", () => {
  test("name, username and password are enough", () => {
    expect(failed(parse(blank))).toEqual([]);
    expect(failed(parse({ ...blank, fullName: "", userName: "", password: "" }))).toEqual([
      "fullName",
      "userName",
      "password"
    ]);
  });

  test("an optional field that is filled in is still checked", () => {
    expect(failed(parse({ ...blank, email: "bukan-email" }))).toEqual(["email"]);
    expect(failed(parse({ ...blank, phoneNumber: "12" }))).toEqual(["phoneNumber"]);
  });

  test("editing does not ask for the password again", () => {
    expect(failed(parse({ ...blank, password: "" }, false))).toEqual([]);
  });

  test("untouched fields are not sent as empty text", () => {
    expect(withoutEmpty({ fullName: "Rina", email: "", isActive: false })).toEqual({
      fullName: "Rina",
      isActive: false
    });
  });

  test("no document is demanded before saving", () => {
    for (const page of ["Add", "Edit"])
      expect(read(`page/employee/${page}Employee.jsx`)).not.toMatch(/ocumentRequired/);
  });
});

describe("member form", () => {
  test("a business without tiers can add a member with a name and a phone", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <AddMember />
        </MemoryRouter>
      </QueryClientProvider>
    );
    const type = (name, value) =>
      fireEvent.change(document.querySelector(`input[name="${name}"]`), { target: { value } });
    type("name", "Bu Sari");
    type("phoneNumber", "081234567890");
    fireEvent.click(screen.getByRole("button", { name: /page.member.button.save/ }));
    await waitFor(() => expect(addMember).toHaveBeenCalled());
    expect(addMember.mock.calls[0][0]).toMatchObject({
      nameMember: "Bu Sari",
      phoneNumber: "081234567890",
      tier: null,
      gender: ""
    });
  });
});

describe("help menu", () => {
  const openMenu = async (role) => {
    const user = userEvent.setup();
    render(<HelpMenu role={role} />);
    await user.click(screen.getByRole("button", { name: "header.help" }));
    return user;
  };

  test("the owner opens the chat and the guide from the header", async () => {
    const heard = [];
    for (const name of [FAQ_CHAT_OPEN, GUIDE_OPEN])
      window.addEventListener(name, () => heard.push(name));
    const user = await openMenu("super_admin");
    await user.click(screen.getByRole("menuitem", { name: "header.askHelp" }));
    fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    await user.click(screen.getByRole("button", { name: "header.help" }));
    await user.click(screen.getByRole("menuitem", { name: "guide.menu.guide" }));
    expect(heard).toEqual([FAQ_CHAT_OPEN, GUIDE_OPEN]);
  });

  test("staff only see the chat: the tour and guide are the owner's", async () => {
    await openMenu("kasir");
    expect(screen.getAllByRole("menuitem")).toHaveLength(1);
  });
});

test("the outlet picked in the header never counts as a list filter", () => {
  const files = [];
  const walk = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else if (e.name.endsWith(".jsx")) files.push(full);
    });
  walk(path.join(__dirname, "../page"));
  const wrong = files.filter((f) =>
    (fs.readFileSync(f, "utf8").match(/const (?:isFiltered|hasActiveFilter) =[^;]*;/g) || []).some(
      (line) => line.includes("storeFilter")
    )
  );
  expect(wrong).toEqual([]);
});

test("an empty date says it is required instead of zod's English text", () => {
  setFriendlyZodErrors((key) => key);
  const result = z.object({ back: z.date({ required_error: "isi" }) }).safeParse({ back: null });
  expect(result.error.errors[0].message).toBe("fieldError.required");
});

test("a refused save says why, also when the reason sits in a list further down", () => {
  const error = jest.spyOn(toast, "error").mockImplementation(() => {});
  announceFormErrors({ employees: { type: "too_small", message: "Pilih minimal satu karyawan" } });
  announceFormErrors({ items: [undefined, { qty: { message: "Jumlah wajib diisi" } }] });
  expect(error.mock.calls.map(([m]) => m)).toEqual([
    "Pilih minimal satu karyawan",
    "Jumlah wajib diisi"
  ]);
  error.mockRestore();
});
