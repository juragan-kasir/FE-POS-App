import React from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import AbortController from "@/components/organism/abort-controller";
import BackupPage from "@/page/backup/BackupPage";
import { getDatabaseBackups, getBackupSchedule } from "@/services/backup";

jest.mock("react-i18next", () => {
  const id = jest.requireActual("../i18n/id.json");
  return {
    useTranslation: () => ({
      t: (key, opts) => id[key] ?? opts?.defaultValue ?? key,
      i18n: { language: "id" }
    })
  };
});
jest.mock("@/hooks/useUserSession", () => ({
  useUserSession: () => ({ roleType: "super_admin", store: 7, fullName: "Owner" })
}));
jest.mock("@/contexts/StoreContext", () => ({
  useStore: () => ({ activeStoreId: "7", activeStoreName: "Toko A", setActiveStore: jest.fn() })
}));
jest.mock("@/services/backup", () => ({
  getDatabaseBackups: jest.fn(),
  getBackupSchedule: jest.fn(),
  downloadMasterDataBackup: jest.fn(),
  createDatabaseBackup: jest.fn(),
  downloadDatabaseBackup: jest.fn(),
  restoreDatabaseBackup: jest.fn(),
  deleteDatabaseBackup: jest.fn(),
  setBackupSchedule: jest.fn()
}));

const forbidden = { response: { status: 403, data: { message: "Forbidden" } } };

beforeEach(() => {
  getDatabaseBackups.mockReset();
  getBackupSchedule.mockReset();
  getDatabaseBackups.mockRejectedValue(forbidden);
  getBackupSchedule.mockRejectedValue(forbidden);
});

test("a 403 abort state shows the access message, not a server error", () => {
  render(<AbortController refetch={jest.fn()} error={forbidden} />);
  expect(screen.getByText("Kamu tidak punya akses ke data ini")).toBeInTheDocument();
  expect(screen.queryByText("Terjadi Kesalahan Server")).not.toBeInTheDocument();
});

test("the backup page passes its 403 to the abort state", async () => {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <BackupPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
  expect(await screen.findByText("Kamu tidak punya akses ke data ini")).toBeInTheDocument();
  expect(screen.queryByText("Terjadi Kesalahan Server")).not.toBeInTheDocument();
});
