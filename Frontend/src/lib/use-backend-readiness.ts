"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { BackendReadiness } from "@/lib/chat-readiness";

const HEALTH_FRESH_MS = 10 * 60 * 1000;
const HEALTH_RETRY_MS = 15_000;

export function useBackendReadiness() {
  const [readiness, setReadiness] = useState<BackendReadiness>("idle");
  const readinessRef = useRef<BackendReadiness>("idle");
  const lastHealthyAtRef = useRef(0);
  const retryAtRef = useRef(0);
  const pendingRef = useRef<Promise<void> | null>(null);

  const updateReadiness = useCallback((next: BackendReadiness) => {
    readinessRef.current = next;
    setReadiness(next);
  }, []);

  const markBackendReady = useCallback(() => {
    lastHealthyAtRef.current = Date.now();
    retryAtRef.current = 0;
    updateReadiness("ready");
  }, [updateReadiness]);

  const wakeBackend = useCallback(() => {
    const now = Date.now();
    if (
      pendingRef.current ||
      (readinessRef.current === "ready" && now - lastHealthyAtRef.current < HEALTH_FRESH_MS) ||
      (readinessRef.current === "unavailable" && now < retryAtRef.current)
    ) return;

    updateReadiness("waking");
    const request = fetch("/api/health", { cache: "no-store" })
      .then((response) => {
        if (response.ok) {
          markBackendReady();
        } else if (readinessRef.current !== "ready") {
          retryAtRef.current = Date.now() + HEALTH_RETRY_MS;
          updateReadiness("unavailable");
        }
      })
      .catch(() => {
        if (readinessRef.current === "ready") return;
        retryAtRef.current = Date.now() + HEALTH_RETRY_MS;
        updateReadiness("unavailable");
      })
      .finally(() => {
        pendingRef.current = null;
      });
    pendingRef.current = request;
  }, [markBackendReady, updateReadiness]);

  useEffect(() => {
    const wakeWhenVisible = () => {
      if (document.visibilityState === "visible") wakeBackend();
    };

    wakeWhenVisible();
    window.addEventListener("focus", wakeWhenVisible);
    document.addEventListener("visibilitychange", wakeWhenVisible);
    return () => {
      window.removeEventListener("focus", wakeWhenVisible);
      document.removeEventListener("visibilitychange", wakeWhenVisible);
    };
  }, [wakeBackend]);

  return { readiness, wakeBackend, markBackendReady };
}
