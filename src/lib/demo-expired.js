// DR-33: teks "masa demo berakhir" yang sama untuk layar login dan overlay.
export const formatDemoDate = (iso, lang = "id") => {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric"
  }).format(date);
};

export const demoExpiredText = (t, iso, lang) => {
  const date = formatDemoDate(iso, lang);
  return {
    title: t("error.demoExpiredTitle", { defaultValue: "Masa demo berakhir" }),
    description: date
      ? t("error.demoExpiredDesc", {
          date,
          defaultValue:
            "Masa demo usaha ini sudah berakhir pada {{date}}. Data usaha tetap aman. Hubungi Juragan Kasir untuk lanjut berlangganan."
        })
      : t("error.demoExpiredDescNoDate", {
          defaultValue:
            "Masa demo usaha ini sudah berakhir. Data usaha tetap aman. Hubungi Juragan Kasir untuk lanjut berlangganan."
        })
  };
};
