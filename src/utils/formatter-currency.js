export { formatRupiah as formatCurrencyRupiah } from "@/lib/format";

export const formatRupiahPlain = (number) => new Intl.NumberFormat("id-ID").format(number);
