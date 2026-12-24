import React from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, PackageX } from "lucide-react";
import { Button } from "@/components/ui/button";
import SupportButton from "@/components/ui/SupportButton";

// DR-34: halaman milik modul yang dimatikan untuk usaha ini (bukan soal izin
// role, itu AccessDenied).
const FeatureUnavailable = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-2xl border bg-muted/60 text-muted-foreground shadow-sm">
        <PackageX className="h-10 w-10" strokeWidth={1.5} aria-hidden="true" />
      </div>
      <h1 className="text-2xl font-bold text-foreground">{t("error.moduleDisabledTitle")}</h1>
      <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
        {t("error.moduleDisabledDesc")}
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <SupportButton topic={t("error.moduleDisabledTitle")} size="sm" />
        <Button variant="outline" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft size={15} className="mr-1.5" /> {t("common.back")}
        </Button>
      </div>
    </div>
  );
};

export default FeatureUnavailable;
