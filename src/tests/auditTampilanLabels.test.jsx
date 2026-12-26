/* global __dirname */
import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import i18next from "i18next";
import id from "../../public/locales/id/translation.json";
import en from "../../public/locales/en/translation.json";
import NoStore from "@/components/ui/NoStore";
import { storeCategoryLabel } from "@/lib/store-category";
import { formatDateShort, formatDateTimeShort } from "@/lib/locale";
import { paymentMethodName } from "@/utils/payment";
import fs from "fs";
import path from "path";

// Findings of the full page-by-page render audit (2026-12-26).

const t = (key) => id[key] ?? key;
const source = (file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");

// Words that only an untranslated placeholder brings into an Indonesian label.
const ENGLISH =
  /\b(Date|Name|Amount|List|Add|Not|Required|Received|Found|Store|Price|Category|Select|Back|Save|Saving|Delete|Upload|Download|View|Created|Updated|Active|Orders|Notes|Label|Loading|Success|Failed|Next|Prev|Cancel|Actions?|Quantity|Unknown|Showing|Employee|Changes)\b/;
// Format hints and names of things, the same in both languages.
const HINT = /^(Format|Type):|^https?:|^\/|Backup & Restore/;

test("no Indonesian label is an untranslated English placeholder", () => {
  const leftovers = Object.entries(id).filter(
    ([key, value]) =>
      typeof value === "string" && value === en[key] && ENGLISH.test(value) && !HINT.test(value)
  );
  expect(leftovers).toEqual([]);
});

test("no screen claims growth, e-mails or security features that do not exist", () => {
  for (const strings of [id, en]) {
    expect(JSON.stringify(strings)).not.toMatch(
      /\+\d+% (vs|dari)|two-factor|2FA|autentikasi dua faktor/i
    );
  }
  expect(id["page.user.addAdmin.emailConfirmationDesc"]).toMatch(/tidak mengirim email/);
  expect(id["page.member.add.dataConfirmation"]).not.toMatch(/link aktivasi/);
  expect(source("page/member/MemberDetail.jsx")).not.toMatch(/1200|31 Dec 2023/);
  expect(source("page/support/index.jsx")).not.toMatch(/example\.com|3456-7890/);
  expect(source("page/report/BestSellerTab.jsx")).not.toMatch(/value: "0%"/);
});

test("an outlet category reads as its label, never the stored English word", () => {
  expect(storeCategoryLabel(t, { category: "Branch" })).toBe(id["page.location.category.branch"]);
  expect(storeCategoryLabel(t, { mainBranch: true })).toBe(id["page.location.category.mainBranch"]);
  expect(storeCategoryLabel(t, { category: "Kios" })).toBe("Kios");
});

test("a payment method shows its name, an unknown one shows what was stored", () => {
  expect(paymentMethodName(t, "cash")).toBe(id["page.dashboardSuperAdmin.payment.method.CASH"]);
  expect(paymentMethodName(t, null)).toBe("-");
  expect(paymentMethodName(t, "barter")).toBe("barter");
});

test("short dates follow the UI language", () => {
  const original = i18next.language;
  const date = new Date(2026, 7, 5, 9, 4);
  i18next.language = "id";
  expect(formatDateShort(date)).toBe("05 Agu 2026");
  expect(formatDateTimeShort(date)).toMatch(/^05 Agu 2026, 09[.:]04$/);
  i18next.language = "en";
  expect(formatDateShort(date)).toBe("Aug 05, 2026");
  expect(formatDateShort("not a date")).toBe("");
  i18next.language = original;
});

test("with outlets but none picked, the page asks to pick one, not to create one", () => {
  const { rerender } = render(
    <MemoryRouter>
      <NoStore pickFirst />
    </MemoryRouter>
  );
  expect(screen.getByText("page.noStore.pickTitle")).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
  rerender(
    <MemoryRouter>
      <NoStore />
    </MemoryRouter>
  );
  expect(screen.getByRole("button")).toBeTruthy();
});
