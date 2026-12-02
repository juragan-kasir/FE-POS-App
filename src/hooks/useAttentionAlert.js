import { useEffect, useRef } from "react";
import { ATTENTION_BLINK_MS, ATTENTION_MAX_MS } from "@/constants/attentionAlert";
import { playNotificationSound } from "@/utils/notificationSound";

export const useAttentionAlert = (signal, message) => {
  const previousSignal = useRef(null);
  const messageRef = useRef(message);
  messageRef.current = message;

  useEffect(() => {
    if (!signal) {
      previousSignal.current = null;
      return undefined;
    }
    if (previousSignal.current === signal) return undefined;
    previousSignal.current = signal;

    playNotificationSound();
    if (document.hidden !== true) return undefined;

    const originalTitle = document.title;
    const startedAt = Date.now();
    let timer = null;

    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
      document.title = originalTitle;
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", stop);
    };

    const handleVisibility = () => {
      if (!document.hidden) stop();
    };

    timer = setInterval(() => {
      if (Date.now() - startedAt >= ATTENTION_MAX_MS) {
        stop();
        return;
      }
      document.title = document.hidden ? messageRef.current : originalTitle;
    }, ATTENTION_BLINK_MS);

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("focus", stop);
    return stop;
  }, [signal]);
};
