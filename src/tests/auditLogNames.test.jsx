import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import id from "../../public/locales/id/translation.json";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key, opts) => mockId[key] ?? opts?.defaultValue ?? key,
    i18n: { language: "id" }
  })
}));
jest.mock("react-cookie", () => ({
  useCookies: () => [
    { user: { id: 1, roleType: "owner", store: 1 }, activeStore: 1 },
    jest.fn(),
    jest.fn()
  ]
}));
jest.mock("@/hooks/useGlobalStoreFilter", () => ({ useGlobalStoreFilter: () => ["", jest.fn()] }));
jest.mock("@/queries/useLocations", () => ({
  useLocations: () => ({
    data: { data: [{ id: 1, name: "Toko" }] },
    locations: [{ id: 1, name: "Toko" }]
  })
}));
jest.mock("@/components/ui/PageHeader", () => ({ __esModule: true, default: () => null }));
jest.mock("@/services/auditLog", () => ({
  getAuditLogs: jest.fn(() =>
    Promise.resolve({
      data: [
        { id: 1, action: "update", entity: "purchase_order", entityId: 7 },
        { id: 2, action: "create", entity: "memberTier", entityId: 2 },
        { id: 3, action: "two_step", entity: "new_thing", entityId: null }
      ].map((l) => ({ ...l, createdAt: "2027-01-02T09:43:00.000Z" })),
      pagination: { total: 3, totalPages: 1, page: 1 }
    })
  )
}));

const mockId = id;
import AuditLogList from "@/page/audit-log/AuditLogList";

test("the audit log names actions and objects in words, never as codes", async () => {
  const { container } = render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <AuditLogList />
      </MemoryRouter>
    </QueryClientProvider>
  );
  await screen.findByText(/Pesanan belanja/);
  expect(screen.getByText("Diubah")).toBeTruthy();
  expect(screen.getByText(/Tingkat member/)).toBeTruthy();
  // A code without a translation still reads as words.
  expect(screen.getByText("new thing")).toBeTruthy();
  expect(container.textContent).not.toMatch(/purchase_order|memberTier|two_step|UPDATE/);
  expect(container.textContent).toMatch(/0?2 Jan 2027/);
});
