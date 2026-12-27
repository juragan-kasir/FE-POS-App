import React from "react";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { PrinterSettings } from "@/components/ui/kit/printer-settings";
import {
  disconnectPrinter,
  elementToEscpos,
  loadPrinter,
  printDocument,
  savePrinter
} from "@/lib/printer";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (k) => k }) }));
jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn(), warning: jest.fn() }
}));

// Printer USB tiruan: mencatat byte yang diterima.
const fakeUsb = (fail = false) => {
  const got = [];
  const device = {
    productName: "RPP02N",
    configuration: {
      interfaces: [
        {
          interfaceNumber: 0,
          alternate: { endpoints: [{ direction: "out", type: "bulk", endpointNumber: 2 }] }
        }
      ]
    },
    open: async () => {},
    close: async () => {},
    claimInterface: async () => {},
    transferOut: async (_n, part) => {
      if (fail) throw new Error("unplugged");
      got.push(...part);
      return { status: "ok" };
    }
  };
  const usb = {
    devices: [device],
    requestDevice: async () => device,
    getDevices: async () => usb.devices
  };
  Object.defineProperty(navigator, "usb", { value: usb, configurable: true });
  return { usb, text: () => String.fromCharCode(...got) };
};

const receipt = () => {
  const el = document.createElement("div");
  el.innerHTML = `<div style="text-align:center"><b>Warung Café</b></div><hr>
    <div style="display:flex;justify-content:space-between"><span>2 × Kopi</span><span>Rp\u00a030.000</span></div>
    <p>Baris satu<br>Baris dua</p><button>Jangan dicetak</button>`;
  document.body.append(el);
  return el;
};

beforeEach(async () => {
  await disconnectPrinter();
  localStorage.clear();
  document.body.innerHTML = "";
});

test("struk HTML jadi baris 32 kolom, tanpa tombol", async () => {
  const text = String.fromCharCode(...(await elementToEscpos(receipt(), "58mm")));
  expect(text).toContain("Warung Cafe\n");
  expect(text).toContain("-".repeat(32));
  expect(text).toContain("2 x Kopi" + "Rp 30.000".padStart(24) + "\n");
  expect(text).toMatch(/Baris satu\n[^\n]*Baris dua\n/);
  expect(text).not.toContain("Jangan");
});

test("belum diatur: dialog browser seperti biasa", async () => {
  let dialogs = 0;
  expect(
    await printDocument({ element: receipt() }, () => {
      dialogs += 1;
    })
  ).toBe("browser");
  expect(dialogs).toBe(1);
});

test("printer tersimpan: struk langsung terkirim, dialog tidak dibuka", async () => {
  const printer = fakeUsb();
  savePrinter({ mode: "usb", paper: "58mm", name: "RPP02N" });
  let dialogs = 0;
  expect(
    await printDocument({ element: receipt() }, () => {
      dialogs += 1;
    })
  ).toBe("direct");
  expect(printer.text()).toContain("Warung Cafe");
  expect(dialogs).toBe(0);
});

test("printer tidak ada: dialog browser sebagai cadangan", async () => {
  fakeUsb().usb.devices = [];
  savePrinter({ mode: "usb", paper: "58mm", name: "RPP02N" });
  let dialogs = 0;
  expect(
    await printDocument({ element: receipt() }, () => {
      dialogs += 1;
    })
  ).toBe("fallback");
  expect(dialogs).toBe(1);
});

test("putus saat mengirim: error, tidak dicetak ulang diam-diam", async () => {
  fakeUsb(true);
  savePrinter({ mode: "usb", paper: "58mm", name: "RPP02N" });
  let dialogs = 0;
  await expect(
    printDocument({ element: receipt() }, () => {
      dialogs += 1;
    })
  ).rejects.toMatchObject({ code: "SEND_FAILED" });
  expect(dialogs).toBe(0);
});

test("panel: pilih USB, sambungkan, lalu tes cetak", async () => {
  const printer = fakeUsb();
  render(<PrinterSettings />);
  fireEvent.click(screen.getByRole("radio", { name: /printer\.mode\.usb/ }));
  fireEvent.click(screen.getByRole("button", { name: "printer.connect" }));
  await waitFor(() =>
    expect(loadPrinter()).toEqual({ mode: "usb", paper: "58mm", name: "RPP02N" })
  );
  const test = await screen.findByRole("button", { name: "printer.test" });
  await waitFor(() => expect(test.hasAttribute("disabled")).toBe(false));
  fireEvent.click(test);
  await waitFor(() => expect(printer.text()).toContain("TES PRINTER"));
});

const useDevice = (userAgent, maxTouchPoints) => {
  Object.defineProperty(navigator, "userAgent", { value: userAgent, configurable: true });
  Object.defineProperty(navigator, "maxTouchPoints", { value: maxTouchPoints, configurable: true });
};

describe("petunjuk sesuai perangkat", () => {
  beforeEach(() => {
    Reflect.deleteProperty(navigator, "usb");
  });
  afterEach(() => {
    Reflect.deleteProperty(navigator, "userAgent");
    Reflect.deleteProperty(navigator, "maxTouchPoints");
  });

  test("iPad: hanya dialog print, tidak disuruh pindah ke Chrome", () => {
    useDevice("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/18.0 Safari/605.1.15", 5);
    render(<PrinterSettings />);
    expect(screen.getAllByRole("radio")).toHaveLength(1);
    expect(screen.getByText("printer.hintApple")).toBeTruthy();
    expect(screen.queryByText("printer.hintBrowser")).toBeNull();
  });

  test("Safari di Mac: disarankan Chrome atau Edge", () => {
    useDevice("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/18.0 Safari/605.1.15", 0);
    render(<PrinterSettings />);
    expect(screen.getByText("printer.hintBrowser")).toBeTruthy();
    expect(screen.queryByText("printer.hintApple")).toBeNull();
  });
});
