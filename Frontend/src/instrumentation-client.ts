import posthog from "posthog-js";

const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;

if (token && host) {
  posthog.init(token, {
    api_host: host,
    defaults: "2026-08-30",
    capture_pageview: "history_change",
    capture_pageleave: false,
    autocapture: false,
    disable_session_recording: window.location.pathname.startsWith("/admin"),
    session_recording: {
      maskAllInputs: false,
      maskInputOptions: { password: true },
    },
    capture_exceptions: false,
    before_send: (event) =>
      window.location.pathname.startsWith("/admin") ? null : event,
  });
}

export function onRouterTransitionStart(url: string) {
  if (!token || !host) return;
  const nextPath = new URL(url, window.location.origin).pathname;
  if (nextPath.startsWith("/admin")) {
    posthog.stopSessionRecording();
  } else if (window.location.pathname.startsWith("/admin")) {
    posthog.startSessionRecording();
  }
}
