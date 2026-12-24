// Alone in its file: Jest cannot read import.meta, so package.json maps this
// module to a stub there.
export const SUPPORT_WHATSAPP_NUMBER = import.meta.env.VITE_CONSULT_WHATSAPP_NUMBER;
