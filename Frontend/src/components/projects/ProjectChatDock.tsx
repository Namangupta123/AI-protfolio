"use client";

import { useEffect, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { TextStreamChatTransport, type UIMessage, isTextUIPart } from "ai";
import { X } from "lucide-react";
import { QuipIcon } from "@/components/quip/QuipIcon";
import { QuipCompanion } from "@/components/quip/QuipCompanion";
import { MessageList } from "@/components/chat/MessageList";
import { BottomBar } from "@/components/chat/BottomBar";
import { stripSuggestionPayload } from "@/lib/chat-messages";
import type { BackendReadiness } from "@/lib/chat-readiness";
import { capturePortfolioEvent } from "@/lib/analytics";

type StoredEntry = { role: "you" | "ai"; text: string; id: string; timestamp: number };

function getChatId() {
  let id = sessionStorage.getItem("chatId");
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem("chatId", id);
  }
  return id;
}

export function ProjectChatDock({ projectTitle }: { projectTitle?: string }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [readiness, setReadiness] = useState<BackendReadiness>("idle");
  const [timestamps, setTimestamps] = useState<Record<string, number>>({});
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const [chatId] = useState(() => typeof window !== "undefined" ? getChatId() : "");
  const { messages, sendMessage, setMessages, status, error, regenerate } = useChat({
    transport: new TextStreamChatTransport({ api: "/api/chat" }),
    id: chatId,
  });

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("chatMessages");
      if (raw) {
        const entries = JSON.parse(raw) as StoredEntry[];
        setMessages(entries.map((entry) => ({
          id: entry.id,
          role: entry.role === "you" ? "user" : "assistant",
          parts: [{ type: "text" as const, text: entry.text }],
        })));
        setTimestamps(Object.fromEntries(entries.map((entry) => [entry.id, entry.timestamp])));
      }
    } catch {
      // Browser storage is optional.
    }
    setHydrated(true);
  }, [setMessages]);

  useEffect(() => {
    setTimestamps((previous) => {
      const next = { ...previous };
      let changed = false;
      for (const message of messages) {
        if (!next[message.id]) {
          next[message.id] = Date.now();
          changed = true;
        }
      }
      return changed ? next : previous;
    });
  }, [messages]);

  useEffect(() => {
    if (!hydrated || status === "streaming" || status === "submitted") return;
    try {
      const entries: StoredEntry[] = messages.map((message) => ({
        id: message.id,
        role: message.role === "user" ? "you" : "ai",
        text: stripSuggestionPayload(message.parts.filter(isTextUIPart).map((part) => part.text).join("")),
        timestamp: timestamps[message.id] ?? Date.now(),
      }));
      sessionStorage.setItem("chatMessages", JSON.stringify(entries));
    } catch {
      // Browser storage is optional.
    }
  }, [hydrated, messages, status, timestamps]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onDialogKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = [...dialogRef.current.querySelectorAll<HTMLElement>("button:not([disabled]), a[href], textarea:not([disabled])")];
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
    window.addEventListener("keydown", onDialogKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onDialogKey);
      document.querySelector<HTMLButtonElement>("[data-quip-trigger]")?.focus();
    };
  }, [open]);

  useEffect(() => {
    if (open) requestAnimationFrame(() => composerRef.current?.focus());
  }, [open]);

  const busy = status === "submitted" || status === "streaming";
  const quipState = status === "submitted" ? "searching" : status === "streaming" ? "speaking" : input.trim() ? "listening" : "idle";

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    capturePortfolioEvent("portfolio_question_submitted", { surface: "project_chat", entry_point: "composer" });
    sendMessage({ text });
    setInput("");
  }

  function askFromCompanion(text: string) {
    setOpen(true);
    if (busy) {
      setInput(text);
    } else {
      capturePortfolioEvent("portfolio_question_submitted", { surface: "project_chat", entry_point: "companion" });
      sendMessage({ text });
    }
  }

  return (
    <>
      <QuipCompanion
        state={quipState}
        onAsk={askFromCompanion}
        prompts={projectTitle ? [`What is ${projectTitle}?`, `What was the contribution to ${projectTitle}?`] : ["Which projects should I explore?", "What decisions shaped the projects?"]}
      />
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-end bg-[#071316]/55 sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
          <section ref={dialogRef} role="dialog" aria-modal="true" aria-label="Ask about the work" className="flex h-[min(90dvh,760px)] w-full flex-col overflow-hidden rounded-t-[1.75rem] border border-border bg-background shadow-2xl sm:h-[min(82dvh,760px)] sm:max-w-xl sm:rounded-[1.75rem]">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><QuipIcon className="h-7 w-7" /></span>
                <div>
                  <h2 className="text-base font-semibold">Your guide</h2>
                  <p className="text-xs text-muted-foreground">{projectTitle ? `Explore ${projectTitle} and related work` : "Explore the portfolio"}</p>
                </div>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-2 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" aria-label="Close chat"><X className="h-5 w-5" /></button>
            </div>
            <div data-quip-anchor="answer" className="flex min-h-0 flex-1 flex-col">
              {messages.length ? (
                <MessageList messages={messages} status={status} error={error} regenerate={regenerate} timestamps={timestamps} suggestions={[]} suggestionsMessageId={null} suggestionsLoading={false} onSelectSuggestion={() => {}} readiness={readiness} />
              ) : (
                <div className="flex flex-1 flex-col justify-center px-7 py-10">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">A good place to start</p>
                  <p className="mt-3 text-2xl font-semibold leading-tight tracking-[-0.04em]">{projectTitle ? `Ask about ${projectTitle}.` : "Ask about the work."}</p>
                  <p className="mt-3 max-w-sm text-sm leading-6 text-muted-foreground">Explore the résumé and reviewed project details. Open the case study for the verified record.</p>
                </div>
              )}
            </div>
            <BottomBar ref={composerRef} input={input} setInput={setInput} onSubmit={submit} disabled={busy} mode="conversation" readiness={readiness} onIntent={() => {
              if (readiness !== "idle") return;
              setReadiness("waking");
              fetch("/api/health").then((response) => setReadiness(response.ok ? "ready" : "unavailable")).catch(() => setReadiness("unavailable"));
            }} />
          </section>
        </div>
      )}
    </>
  );
}
