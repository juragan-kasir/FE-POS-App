// GENERATED from POS-APP design/ui-kit — edit there, run sync.mjs
// Printer struk per perangkat: browser bicara langsung ke printer thermal
// (Bluetooth LE, USB, atau port serial) dengan ESC/POS. Dokumen yang dicetak
// adalah HTML struk yang sudah ada, diubah jadi teks, jadi tiap app tidak
// perlu renderer kedua. Kalau printer belum tersambung, pemanggil memakai
// dialog cetak browser seperti biasa.

const STORAGE_KEY = "pos.printer.v1";
export const COLUMNS = { "58mm": 32, "80mm": 48 };
const DOTS = { "58mm": 384, "80mm": 576 };
const BAUD_RATE = 9600;

// Layanan BLE yang dipakai printer thermal murah. Browser hanya memberi akses
// ke layanan yang disebut di sini.
const BLE_SERVICES = [
  "000018f0-0000-1000-8000-00805f9b34fb",
  "0000ff00-0000-1000-8000-00805f9b34fb",
  "0000ffe0-0000-1000-8000-00805f9b34fb",
  "0000fff0-0000-1000-8000-00805f9b34fb",
  "49535343-fe7d-4ae5-8fa9-9fafd205e455",
  "e7810a71-73ae-499d-8c15-faa9aef0c3f2"
];

export class PrinterError extends Error {
  constructor(code, cause) {
    super(code);
    this.name = "PrinterError";
    this.code = code;
    this.cause = cause;
  }
}

// ---------------------------------------------------------------- pengaturan

/** null = belum pernah diatur di perangkat ini. */
export const loadPrinter = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved || !["browser", "bluetooth", "usb", "serial"].includes(saved.mode)) return null;
    return {
      mode: saved.mode,
      paper: saved.paper === "80mm" ? "80mm" : "58mm",
      name: saved.name || ""
    };
  } catch {
    return null;
  }
};

export const savePrinter = (settings) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    /* penyimpanan diblokir: pengaturan berlaku sampai halaman ditutup */
  }
};

const nav = () => (typeof navigator === "undefined" ? {} : navigator);

/** Perangkat yang sedang dipakai, untuk nama dan petunjuk yang pas. */
export const detectDevice = () => {
  const { userAgent: ua = "", maxTouchPoints = 0 } = nav();
  if (/iPhone|iPod/.test(ua)) return "iphone";
  // iPad mengaku sebagai Mac; Mac asli tidak punya layar sentuh.
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1)) return "ipad";
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? "androidPhone" : "androidTablet";
  if (/CrOS/.test(ua)) return "chromebook";
  if (/Macintosh/.test(ua)) return "mac";
  if (/Windows/.test(ua)) return "windows";
  return "other";
};

export const printerSupport = () => ({
  bluetooth: Boolean(nav().bluetooth),
  usb: Boolean(nav().usb),
  serial: Boolean(nav().serial)
});

// ------------------------------------------------------------------ sambungan

let link = null; // { mode, name, write(bytes), close() }
let queue = Promise.resolve();

export const isPrinterConnected = () => Boolean(link);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const inChunks = async (bytes, size, write) => {
  for (let i = 0; i < bytes.length; i += size) await write(bytes.slice(i, i + size));
};

const openBluetooth = async (device) => {
  const server = await device.gatt.connect();
  for (const service of await server.getPrimaryServices()) {
    const found = (await service.getCharacteristics()).find(
      (c) => c.properties.write || c.properties.writeWithoutResponse
    );
    if (!found) continue;
    const opened = {
      mode: "bluetooth",
      name: device.name || "Bluetooth",
      write: (bytes) =>
        inChunks(bytes, 100, async (part) => {
          if (found.properties.write) await found.writeValueWithResponse(part);
          else {
            await found.writeValueWithoutResponse(part);
            await sleep(20);
          }
        }),
      close: async () => device.gatt.disconnect()
    };
    device.addEventListener(
      "gattserverdisconnected",
      () => {
        if (link === opened) link = null;
      },
      { once: true }
    );
    return opened;
  }
  device.gatt.disconnect();
  throw new PrinterError("NOT_A_PRINTER");
};

const openUsb = async (device) => {
  await device.open();
  if (!device.configuration) await device.selectConfiguration(1);
  for (const face of device.configuration.interfaces) {
    const out = face.alternate.endpoints.find((e) => e.direction === "out" && e.type === "bulk");
    if (!out) continue;
    await device.claimInterface(face.interfaceNumber);
    return {
      mode: "usb",
      name: device.productName || "USB",
      write: (bytes) =>
        inChunks(bytes, 4096, async (part) => {
          const result = await device.transferOut(out.endpointNumber, part);
          if (result.status !== "ok") throw new PrinterError("SEND_FAILED");
        }),
      close: () => device.close()
    };
  }
  await device.close();
  throw new PrinterError("NOT_A_PRINTER");
};

const openSerial = async (port) => {
  await port.open({ baudRate: BAUD_RATE });
  return {
    mode: "serial",
    name: "Serial",
    write: async (bytes) => {
      const writer = port.writable.getWriter();
      try {
        await inChunks(bytes, 256, (part) => writer.write(part));
      } finally {
        writer.releaseLock();
      }
    },
    close: () => port.close()
  };
};

const TRANSPORT = {
  bluetooth: {
    ask: () =>
      nav().bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: BLE_SERVICES }),
    // getDevices() belum ada di semua Chrome
    known: async () => (nav().bluetooth.getDevices ? nav().bluetooth.getDevices() : []),
    nameOf: (device) => device.name,
    open: openBluetooth
  },
  usb: {
    ask: () => nav().usb.requestDevice({ filters: [] }),
    known: () => nav().usb.getDevices(),
    nameOf: (device) => device.productName,
    open: openUsb
  },
  serial: {
    ask: () => nav().serial.requestPort(),
    known: () => nav().serial.getPorts(),
    nameOf: () => "Serial",
    open: openSerial
  }
};

const failure = (error, code) =>
  error instanceof PrinterError ? error : new PrinterError(code, error);

export const disconnectPrinter = async () => {
  const current = link;
  link = null;
  try {
    await current?.close();
  } catch {
    /* perangkat sudah dicabut */
  }
};

/** Harus dipanggil dari klik: browser menampilkan daftar perangkat. */
export const connectPrinter = async (mode, paper = "58mm") => {
  if (!printerSupport()[mode]) throw new PrinterError("NOT_SUPPORTED");
  let device;
  try {
    device = await TRANSPORT[mode].ask();
  } catch (error) {
    throw new PrinterError(error?.name === "NotFoundError" ? "CANCELLED" : "CONNECT_FAILED", error);
  }
  await disconnectPrinter();
  try {
    link = await TRANSPORT[mode].open(device);
  } catch (error) {
    throw failure(error, "CONNECT_FAILED");
  }
  savePrinter({ mode, paper, name: link.name });
  return link.name;
};

/** Sambungkan lagi ke perangkat yang sudah diizinkan, tanpa bertanya. */
const reconnect = async ({ mode, name }) => {
  if (link?.mode === mode) return;
  if (!printerSupport()[mode]) throw new PrinterError("NOT_SUPPORTED");
  try {
    const devices = [...(await TRANSPORT[mode].known())];
    const device =
      devices.find((d) => (TRANSPORT[mode].nameOf(d) || "") === name) ||
      (devices.length === 1 && devices[0]);
    if (!device) throw new PrinterError("NOT_CONNECTED");
    link = await TRANSPORT[mode].open(device);
  } catch (error) {
    throw failure(error, "NOT_CONNECTED");
  }
};

const send = async (bytes) => {
  try {
    await link.write(bytes);
  } catch (error) {
    await disconnectPrinter();
    throw new PrinterError("SEND_FAILED", error);
  }
};

// -------------------------------------------------------------------- ESC/POS

const REPLACE = {
  "×": "x",
  "·": "-",
  "•": "-",
  "–": "-",
  "—": "-",
  "→": "->",
  "…": "...",
  "“": '"',
  "”": '"',
  "‘": "'",
  "’": "'",
  "\u00a0": " ",
  "\u202f": " "
};

/** Font bawaan printer hanya aman untuk ASCII. */
export const toAscii = (text) =>
  String(text)
    .replace(/[×·•–—→…“”‘’\u00a0\u202f]/g, (c) => REPLACE[c])
    .normalize("NFD")
    .replace(/[^\n\x20-\x7e]/g, "");

const wrap = (text, width) => {
  const lines = [""];
  for (let word of text.split(" ")) {
    const last = lines[lines.length - 1];
    if (last && last.length + 1 + word.length <= width) {
      lines[lines.length - 1] = `${last} ${word}`;
      continue;
    }
    if (last) lines.push("");
    while (word.length > width) {
      lines[lines.length - 1] = word.slice(0, width);
      lines.push("");
      word = word.slice(width);
    }
    lines[lines.length - 1] = word;
  }
  return lines;
};

export const rowLines = (left, right, width) =>
  left.length + 1 + right.length <= width
    ? [left + right.padStart(width - left.length)]
    : [...wrap(left, width), ...wrap(right, width).map((part) => part.padStart(width))];

const clean = (text) => toAscii(text).replace(/\s+/g, " ").trim();

const visible = (el) => {
  if (/^(SCRIPT|STYLE|BUTTON|TEMPLATE)$/.test(el.tagName)) return false;
  return el.ownerDocument.defaultView.getComputedStyle(el).display !== "none";
};

const textOf = (node) => {
  if (node.nodeType === 3) return node.nodeValue;
  if (node.nodeType !== 1 || !visible(node)) return "";
  const text = [...node.childNodes].map(textOf).join("");
  return node.ownerDocument.defaultView.getComputedStyle(node).textTransform === "uppercase"
    ? text.toUpperCase()
    : text;
};

/** Gambar/barcode jadi titik hitam-putih; null bila tidak bisa digambar. */
const rasterize = async (el, maxDots) => {
  try {
    const box = el.viewBox?.baseVal;
    const isSvg = el.tagName.toLowerCase() === "svg";
    const natural = isSvg ? box?.width || el.clientWidth : el.naturalWidth;
    const rect = el.getBoundingClientRect();
    if (!natural || !rect.width) return null;
    // Skala bulat supaya garis barcode tidak kabur; logo dikecilkan.
    const width = isSvg
      ? natural * Math.max(1, Math.floor(maxDots / natural))
      : Math.min(maxDots, Math.round(rect.width * 2));
    if (width > maxDots) return null;
    const height = isSvg
      ? Math.max(24, Math.round(rect.height * 2))
      : Math.round((width * rect.height) / rect.width);
    let image = el;
    if (isSvg) {
      const copy = el.cloneNode(true);
      copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      copy.setAttribute("width", width);
      copy.setAttribute("height", height);
      copy.setAttribute("preserveAspectRatio", "none");
      image = new Image();
      image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
      await image.decode();
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(width / 8) * 8;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, height);
    ctx.imageSmoothingEnabled = !isSvg;
    ctx.drawImage(image, 0, 0, width, height);
    const { data } = ctx.getImageData(0, 0, canvas.width, height);
    const row = canvas.width / 8;
    const bits = new Uint8Array(row * height);
    for (let i = 0; i < canvas.width * height; i++) {
      const luma = 0.3 * data[i * 4] + 0.59 * data[i * 4 + 1] + 0.11 * data[i * 4 + 2];
      if (luma < 128) bits[i >> 3] |= 0x80 >> (i & 7);
    }
    return [0x1d, 0x76, 0x30, 0, row & 255, row >> 8, height & 255, height >> 8, ...bits];
  } catch {
    return null; // mis. logo dari domain lain: struk tetap dicetak tanpa logo
  }
};

const isBlock = (display) => !/^(inline|contents)/.test(display);

/** Ubah elemen struk yang sudah dirender jadi perintah ESC/POS. */
export const elementToEscpos = async (root, paper = "58mm") => {
  const width = COLUMNS[paper] || COLUMNS["58mm"];
  const view = root.ownerDocument.defaultView;
  const baseSize = parseFloat(view.getComputedStyle(root).fontSize) || 11;
  const out = [0x1b, 0x40];
  const ascii = (text) => {
    for (const c of text) out.push(c.charCodeAt(0));
  };
  const line = (lines, { center, bold, big } = {}) => {
    out.push(
      0x1b,
      0x61,
      center ? 1 : 0,
      0x1b,
      0x45,
      bold ? 1 : 0,
      0x1b,
      0x21,
      (big ? 0x10 : 0) | (bold ? 8 : 0)
    );
    lines.forEach((text) => ascii(`${text}\n`));
  };
  const look = (el) => {
    const css = view.getComputedStyle(el);
    return {
      center: css.textAlign === "center",
      bold: css.fontWeight === "bold" || Number(css.fontWeight) >= 600,
      big: parseFloat(css.fontSize) >= baseSize * 1.35
    };
  };

  const walk = async (el) => {
    if (!visible(el)) return;
    const css = view.getComputedStyle(el);
    const tag = el.tagName.toLowerCase();
    if (tag === "svg" || tag === "img") {
      const image = await rasterize(el, DOTS[paper] || DOTS["58mm"]);
      if (image) {
        out.push(0x1b, 0x61, 1);
        for (const byte of image) out.push(byte);
        out.push(0x0a);
      }
      return;
    }
    const text = clean(textOf(el));
    if (tag === "hr" || (!text && !el.querySelector("svg,img"))) {
      if (tag === "hr" || parseFloat(css.borderTopWidth) > 0) line(["-".repeat(width)]);
      return;
    }
    const kids = [...el.children].filter(visible);
    const isRow =
      tag === "tr" || (css.display === "flex" && css.justifyContent === "space-between");
    if (isRow && kids.length > 1) {
      const [first, ...rest] = kids;
      const right = rest
        .map((kid) => clean(textOf(kid)))
        .filter(Boolean)
        .join("  ");
      const style = look(el);
      line(rowLines(clean(textOf(first)), right, width), {
        bold: style.bold || look(first).bold,
        big: style.big
      });
      return;
    }

    let inline = "";
    let inlineLook = look(el);
    const flush = () => {
      const parts = clean(inline);
      if (parts) line(wrap(parts, width), inlineLook);
      inline = "";
      inlineLook = look(el);
    };
    for (const node of el.childNodes) {
      if (node.nodeType === 3) inline += node.nodeValue;
      else if (node.nodeType === 1 && visible(node)) {
        if (node.tagName === "BR") flush();
        else if (
          /^(svg|img)$/i.test(node.tagName) ||
          isBlock(view.getComputedStyle(node).display) ||
          node.querySelector("svg,img")
        ) {
          flush();
          await walk(node);
        } else {
          if (!clean(inline)) inlineLook = { ...look(node), center: inlineLook.center };
          inline += textOf(node);
        }
      }
    }
    flush();
    if (css.breakAfter === "page" || css.pageBreakAfter === "always") ascii("\n\n\n");
  };

  await walk(root);
  ascii("\n\n\n\n");
  if (paper === "80mm") out.push(0x1d, 0x56, 0x42, 0); // potong kertas
  return Uint8Array.from(out);
};

/** ESC/POS yang sudah jadi teks (FE-POS) ke byte. */
export const textToBytes = (text) =>
  Uint8Array.from(
    [...String(text).normalize("NFD")]
      .flatMap((c) => [...(REPLACE[c] ?? c)])
      .map((c) => c.codePointAt(0))
      .filter((code) => code < 128)
  );

const withHtml = async (html, convert) => {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;left:-9999px;top:0;width:320px;height:600px;border:0;";
  document.body.appendChild(frame);
  try {
    const doc = frame.contentDocument;
    doc.open();
    doc.write(html);
    doc.close();
    return await convert(doc.body);
  } finally {
    frame.remove();
  }
};

/**
 * Cetak satu dokumen: { element } | { html } | { bytes }.
 * - "direct"   terkirim langsung ke printer
 * - "browser"  dialog cetak browser (dipilih, atau belum diatur)
 * - "fallback" printer tidak tersambung, dialog browser dibuka sebagai gantinya
 * Gagal di tengah pengiriman melempar SEND_FAILED: sebagian mungkin sudah
 * tercetak, jadi tidak dicetak ulang otomatis.
 */
export const printDocument = (source, browserPrint) => {
  const settings = loadPrinter();
  if (!settings || settings.mode === "browser") {
    browserPrint();
    return Promise.resolve("browser");
  }
  const job = queue.then(async () => {
    try {
      await reconnect(settings);
    } catch {
      browserPrint();
      return "fallback";
    }
    const toBytes = (el) => elementToEscpos(el, settings.paper);
    const bytes =
      source.bytes ||
      (source.html ? await withHtml(source.html, toBytes) : await toBytes(source.element));
    await send(bytes);
    return "direct";
  });
  queue = job.catch(() => {});
  return job;
};

/** Halaman tes; juga menyambungkan ulang bila perlu. */
export const printTest = (settings, title = "TES PRINTER") => {
  const width = COLUMNS[settings.paper] || COLUMNS["58mm"];
  const text = `\x1b@\x1ba\x01\x1bE\x01${title}\x1bE\x00\n\x1ba\x00${"-".repeat(width)}\n${rowLines("Kiri", "Kanan", width)[0]}\n${"1234567890".repeat(5).slice(0, width)}\n${"-".repeat(width)}\n\n\n\n`;
  const job = queue.then(async () => {
    await reconnect(settings);
    await send(textToBytes(text));
  });
  queue = job.catch(() => {});
  return job;
};
