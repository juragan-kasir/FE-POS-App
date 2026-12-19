import React from "react";
import { useTranslation } from "react-i18next";
import { LogOut, RefreshCw, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTenantBlockStore } from "@/state/tenant-block";
import { endSession, SESSION_END_REASON } from "@/services/session";
import { demoExpiredText } from "@/lib/demo-expired";

// Layar penuh saat tenant/outlet ditangguhkan. Tidak memanggil endSession
// otomatis supaya user membaca sebabnya; tombol Keluar tetap tersedia.
const TenantBlockedOverlay = () => {
  const { t, i18n } = useTranslation();
  const block = useTenantBlockStore((state) => state.block);
  if (!block) return null;
  const staleStore = block.code === "STALE_STORE_CONTEXT";
  // DR-33: masa demo habis punya judul + teks sendiri (dengan tanggal).
  const demo =
    block.code === "DEMO_EXPIRED" ? demoExpiredText(t, block.demoExpiresAt, i18n?.language) : null;
  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-background/95 p-6 backdrop-blur">
      <div className="w-full max-w-md text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border bg-amber-100 text-amber-700 shadow-sm dark:bg-amber-900/40 dark:text-amber-400">
          <Store className="h-8 w-8" strokeWidth={1.5} />
        </div>
        <h1 className="mt-4 text-lg font-bold md:text-xl">
          {demo
            ? demo.title
            : staleStore
              ? t("error.staleStoreTitle", { defaultValue: "Outlet tidak tersedia" })
              : t("error.tenantBlockedTitle", { defaultValue: "Usaha tidak aktif" })}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {demo?.description ||
            block.message ||
            (staleStore
              ? t("error.staleStoreDesc", {
                  defaultValue:
                    "Outlet yang terakhir dipakai sudah tidak tersedia untuk akun ini. Pilih outlet lain atau hubungi admin usaha."
                })
              : t("error.tenantBlockedDesc", {
                  defaultValue:
                    "Akses ke usaha ini sedang ditangguhkan atau tidak lagi aktif. Hubungi admin Juragan Kasir untuk mengaktifkan kembali."
                }))}
        </p>
        <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
          <Button onClick={() => window.location.reload()} className="gap-2">
            <RefreshCw size={16} />
            {t("common.tryAgain", { defaultValue: "Coba lagi" })}
          </Button>
          <Button
            variant="outline"
            className="gap-2"
            onClick={() => void endSession({ reason: SESSION_END_REASON.LOGOUT, revoke: true })}>
            <LogOut size={16} />
            {t("common.logout", { defaultValue: "Keluar" })}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default TenantBlockedOverlay;
