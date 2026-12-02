import { useEffect, useRef } from "react";
import { playNotificationSound } from "@/utils/notificationSound";

export const useBeepOnNewIds = (ids, { enabled = true, ready = true } = {}) => {
  const seenIds = useRef(null);

  useEffect(() => {
    if (!ready) return;
    const currentIds = new Set(ids.map(String));
    if (seenIds.current === null) {
      seenIds.current = currentIds;
      return;
    }
    if (enabled) {
      const hasNew = [...currentIds].some((id) => !seenIds.current.has(id));
      if (hasNew) playNotificationSound();
    }
    seenIds.current = currentIds;
  }, [ids, enabled, ready]);
};
