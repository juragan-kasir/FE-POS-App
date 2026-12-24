/* eslint-disable no-undef */
// DR-33: an expired demo tenant. The BE answers 403 { code: "DEMO_EXPIRED",
// demoExpiresAt } at login and on every request. The app shows its own
// "masa demo berakhir" screen (with the end date) instead of ending the
// session or showing the generic suspended-tenant text.
import React from "react";
import { act, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import TenantBlockedOverlay from "@/components/organism/TenantBlockedOverlay";
import { useTenantBlockStore } from "@/state/tenant-block";

jest.mock("@/utils/endpoints", () => ({ ENDPOINT: { BASE_URL: "http://api.test" } }));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key, opts = {}) => (opts.defaultValue || key).replace("{{date}}", opts.date ?? ""),
    i18n: { language: "id" }
  })
}));

const demoBody = { code: "DEMO_EXPIRED", message: "x", demoExpiresAt: "2026-12-20T03:00:00.000Z" };
const apiError = (status, data) => ({ response: { status, data } });

describe("tenant-block helpers", () => {
  const {
    isDemoExpiredError,
    isTenantBlockError,
    tenantBlockFromError
  } = require("@/state/tenant-block");

  test("DEMO_EXPIRED is a tenant block that keeps the end date", () => {
    expect(isDemoExpiredError(apiError(403, demoBody))).toBe(true);
    expect(isDemoExpiredError(apiError(403, { code: "FORBIDDEN" }))).toBe(false);
    expect(isDemoExpiredError(apiError(401, demoBody))).toBe(false);
    expect(isTenantBlockError(apiError(403, demoBody))).toBe(true);
    expect(tenantBlockFromError(apiError(403, demoBody))).toEqual({
      code: "DEMO_EXPIRED",
      message: "x",
      demoExpiresAt: "2026-12-20T03:00:00.000Z"
    });
  });
});

describe("interceptor", () => {
  let axios;
  let axiosInstance;
  let session;
  let navigate;
  let store;

  beforeEach(() => {
    jest.resetModules();
    axios = require("axios");
    session = require("@/services/session");
    axiosInstance = require("@/services/index").axiosInstance;
    store = require("@/state/tenant-block").useTenantBlockStore;
    navigate = jest.spyOn(session.sessionNavigation, "replace").mockImplementation(() => {});
    window.history.pushState({}, "", "/dashboard");
  });
  afterEach(() => jest.restoreAllMocks());

  test("a 403 DEMO_EXPIRED shows the demo block at once, no probe, session kept", async () => {
    const calls = [];
    axiosInstance.defaults.adapter = jest.fn((config) => {
      calls.push(config.url);
      const response = { status: 403, statusText: "403", data: demoBody, headers: {}, config };
      return Promise.reject(new axios.AxiosError("403", "ERR_BAD_REQUEST", config, null, response));
    });
    await expect(axiosInstance.get("/order/get-orders")).rejects.toMatchObject({
      response: { status: 403 }
    });
    await new Promise((r) => setTimeout(r, 0));
    expect(store.getState().block).toMatchObject({
      code: "DEMO_EXPIRED",
      demoExpiresAt: demoBody.demoExpiresAt
    });
    expect(calls).not.toContain("/auth/context");
    expect(navigate).not.toHaveBeenCalled();
  });
});

describe("overlay", () => {
  test("shows the demo title and end date instead of the suspended text", () => {
    render(<TenantBlockedOverlay />);
    act(() =>
      useTenantBlockStore
        .getState()
        .setBlock({ code: "DEMO_EXPIRED", message: "", demoExpiresAt: demoBody.demoExpiresAt })
    );
    expect(screen.getByText("Masa demo berakhir")).toBeInTheDocument();
    expect(screen.getByText(/sudah berakhir pada 20 Desember 2026/)).toBeInTheDocument();
    expect(screen.queryByText(/ditangguhkan/)).not.toBeInTheDocument();
  });

  // CON-3: what happened, the data is safe, and one way to reach us.
  test("a suspended business: own text instead of the server's, with a contact link", () => {
    render(<TenantBlockedOverlay />);
    act(() =>
      useTenantBlockStore
        .getState()
        .setBlock({ code: "STALE_TENANT_CONTEXT", message: "Akses Ditolak" })
    );
    expect(screen.getByText("error.tenantBlockedTitle")).toBeInTheDocument();
    expect(screen.queryByText("Akses Ditolak")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "support.contact" }).getAttribute("href")).toMatch(
      /^(mailto:support@juragankasir\.com|https:\/\/wa\.me\/)/
    );
  });

  test("an unavailable outlet is the business admin's to fix: no contact link", () => {
    render(<TenantBlockedOverlay />);
    act(() =>
      useTenantBlockStore.getState().setBlock({ code: "STALE_STORE_CONTEXT", message: "" })
    );
    expect(screen.getByText("error.staleStoreTitle")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "support.contact" })).not.toBeInTheDocument();
  });
});
