import React from "react";
import { useQuery } from "react-query";
import { useTranslation } from "react-i18next";
import { CalendarClock, Database } from "lucide-react";
import { getBackupSchedule, getDatabaseBackups } from "@/services/backup";
import { dateLocale } from "@/lib/locale";
import { Skeleton } from "@/components/ui/skeleton";
import { useUserSession } from "@/hooks/useUserSession";
import { isGlobalSuperAdmin } from "@/utils/role";

const formatLastBackup = (value) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(dateLocale(), {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(date);
};

export default function BackupStatusCard() {
  const { t } = useTranslation();
  const user = useUserSession();
  const canView = isGlobalSuperAdmin(user);
  const { data, isLoading, isError } = useQuery(
    ["backup-status-latest"],
    () => getDatabaseBackups({ limit: 1 }),
    { enabled: canView }
  );
  const { data: schedule } = useQuery(["db-backup-schedule"], () => getBackupSchedule(), {
    enabled: canView
  });

  if (!canView) return null;
  if (isLoading) return <Skeleton className="h-[76px] w-full rounded-xl" />;
  if (isError) return null;

  const latest = (data?.data || [])[0];
  const last = formatLastBackup(latest?.createdAt);
  const scheduled = !!schedule?.data?.enabled;

  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-card p-4">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Database size={18} aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm font-semibold text-foreground">
            {t("page.dashboard.backup.title")}
          </p>
          <p className="text-xs text-muted-foreground">
            {last
              ? t("page.dashboard.backup.last", { time: last })
              : t("page.dashboard.backup.none")}
          </p>
        </div>
      </div>
      {schedule?.data && (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
            scheduled
              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400"
              : "bg-muted text-muted-foreground"
          }`}>
          <CalendarClock size={13} aria-hidden="true" />
          {scheduled
            ? t("page.dashboard.backup.scheduled")
            : t("page.dashboard.backup.notScheduled")}
        </span>
      )}
    </div>
  );
}
