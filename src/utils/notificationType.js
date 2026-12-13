// E-37 (RV4): tipe notifikasi -> label Indonesia. Tipe yang belum dikenal
// jatuh ke teks yang dikirim BE (title), bukan slug mentah.
export const notificationTypeLabel = (t, notif) => {
  if (!notif?.type) return notif?.title || "";
  const key = `page.notification.types.${notif.type}`;
  const label = t(key);
  return label === key ? notif.title || notif.type : label;
};
