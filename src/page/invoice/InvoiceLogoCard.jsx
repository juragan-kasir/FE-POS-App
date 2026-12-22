import React, { useRef, useState } from "react";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { ImageIcon, Pencil, Trash2, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

const TYPES = ["image/png", "image/jpeg"];
const MAX_BYTES = 5 * 1024 * 1024; // the server refuses more

// Logo of the receipt: one big target to add it, then the logo as it will look
// on paper with "change" and "delete" beside it.
const InvoiceLogoCard = ({ preview, shown, onShownChange, onSelect, onRemove }) => {
  const { t } = useTranslation();
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const pick = (file) => {
    if (!file) return;
    if (!TYPES.includes(file.type) || file.size > MAX_BYTES) {
      toast.error(t("page.invoice.logoCard.invalid"));
      return;
    }
    onSelect(file);
  };
  const openPicker = () => inputRef.current?.click();

  return (
    <div data-tour="invoice-logo" className="rounded-xl border border-border bg-card p-4 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <ImageIcon size={18} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="text-base font-semibold">{t("page.invoice.logo")}</h3>
            <p className="text-xs text-muted-foreground">{t("page.invoice.logoCard.desc")}</p>
          </div>
        </div>
        <Switch
          checked={shown}
          onCheckedChange={onShownChange}
          aria-label={t("page.invoice.logoCard.show")}
        />
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={TYPES.join(",")}
        aria-label={t("page.invoice.selectLogo")}
        className="hidden"
        onChange={(e) => {
          pick(e.target.files?.[0]);
          // The same file can be chosen again after a delete.
          e.target.value = "";
        }}
      />

      {preview ? (
        <div className="flex flex-col gap-4 rounded-xl border border-border p-3 sm:flex-row sm:items-center">
          {/* White in dark mode too: this is the colour of the paper. */}
          <div
            className={`flex h-32 w-full shrink-0 items-center justify-center rounded-lg border border-border bg-white p-3 transition-opacity sm:w-48 ${
              shown ? "" : "opacity-40"
            }`}>
            <img
              src={preview}
              alt={t("page.invoice.ui.logoPreview")}
              className="max-h-full max-w-full object-contain"
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">
              {t(shown ? "page.invoice.logoCard.on" : "page.invoice.logoCard.off")}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {t("page.invoice.logoCard.saveHint")}
            </p>
            <div className="mt-3 flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={openPicker}
                className="h-10 flex-1 gap-2 sm:flex-none">
                <Pencil size={16} aria-hidden="true" />
                {t("page.invoice.changeLogo")}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={onRemove}
                className="h-10 flex-1 gap-2 text-destructive hover:bg-destructive/10 hover:text-destructive sm:flex-none">
                <Trash2 size={16} aria-hidden="true" />
                {t("page.invoice.deleteLogo")}
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={openPicker}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            pick(e.dataTransfer.files?.[0]);
          }}
          className={`flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors hover:border-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            dragging ? "border-primary bg-primary/5" : "border-border bg-muted/20"
          }`}>
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <UploadCloud size={22} aria-hidden="true" />
          </span>
          <span className="text-sm font-semibold">{t("page.invoice.logoCard.upload")}</span>
          <span className="text-xs text-muted-foreground">{t("page.invoice.logoCard.hint")}</span>
        </button>
      )}
    </div>
  );
};

InvoiceLogoCard.propTypes = {
  preview: PropTypes.string,
  shown: PropTypes.bool,
  onShownChange: PropTypes.func.isRequired,
  onSelect: PropTypes.func.isRequired,
  onRemove: PropTypes.func.isRequired
};

export default InvoiceLogoCard;
