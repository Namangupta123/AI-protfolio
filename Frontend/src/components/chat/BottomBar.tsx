"use client";

import { forwardRef } from "react";
import { motion } from "framer-motion";
import { MessageSquareText, LoaderCircle } from "lucide-react";
import type { BackendReadiness } from "@/lib/chat-readiness";

const RESUME_URL = process.env.NEXT_PUBLIC_RESUME_URL;

interface BottomBarProps {
  input: string;
  setInput: (value: string) => void;
  onSubmit: (event: React.FormEvent) => void;
  disabled: boolean;
  mode: "hero" | "conversation";
  readiness: BackendReadiness;
  onIntent: () => void;
}

const READINESS_COPY: Record<BackendReadiness, string> = {
  idle: "I’m ready when you are",
  waking: "I’m opening the knowledge base",
  ready: "I’m connected to the work",
  unavailable: "I’m reconnecting — you can still send",
};

export const BottomBar = forwardRef<HTMLTextAreaElement, BottomBarProps>(
  function BottomBar(
    { input, setInput, onSubmit, disabled, mode, readiness, onIntent },
    ref
  ) {
    const isHero = mode === "hero";

    return (
      <motion.div
        layoutId="chat-composer"
        transition={{ type: "spring", stiffness: 320, damping: 32 }}
        className={
          isHero
            ? "w-full"
            : "border-t border-border/70 bg-background/90 px-3 pb-4 pt-3 backdrop-blur-xl sm:px-6 sm:pb-5"
        }
      >
        <div className="mx-auto w-full max-w-3xl">
          <form
            onSubmit={onSubmit}
            data-quip-anchor="composer"
            className={`group/form composer-glow relative overflow-hidden rounded-2xl border bg-card p-2 shadow-sm transition-all duration-300 focus-within:border-primary/70 ${
              isHero
                ? "composer-ready-sweep shadow-[0_24px_70px_-32px_rgba(15,29,34,0.30)]"
                : ""
            }`}
          >
            <label htmlFor={`portfolio-question-${mode}`} className="sr-only">
              Ask a question about the work
            </label>
            <textarea
              ref={ref}
              id={`portfolio-question-${mode}`}
              value={input}
              onFocus={onIntent}
              onChange={(event) => {
                setInput(event.target.value);
                onIntent();
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
              placeholder="Ask about projects or experience…"
              rows={1}
              disabled={disabled}
              autoComplete="off"
              className={`w-full resize-none bg-transparent px-3 text-foreground outline-none placeholder:text-muted-foreground disabled:opacity-50 ${
                isHero
                  ? "min-h-16 py-3 text-base leading-7 sm:min-h-[4.5rem] sm:px-4 sm:text-lg"
                  : "min-h-11 py-2 text-base leading-6 sm:px-4"
              }`}
            />

            <div className="flex items-center justify-between gap-3 border-t border-border/60 px-2 pb-0.5 pt-2 sm:px-3">
              <div
                className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground sm:text-sm"
                role="status"
                aria-live="polite"
              >
                {readiness === "waking" ? (
                  <LoaderCircle className="h-3.5 w-3.5 shrink-0 animate-spin text-amber-500" />
                ) : (
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      readiness === "ready"
                        ? "bg-emerald-500"
                        : readiness === "unavailable"
                          ? "bg-amber-500"
                          : "bg-muted-foreground/35"
                    }`}
                  />
                )}
                <span className="truncate">{READINESS_COPY[readiness]}</span>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span className="hidden font-mono text-xs text-muted-foreground sm:inline">
                  Enter to send
                </span>
                <button
                  type="submit"
                  disabled={!input.trim() || disabled}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground transition-opacity duration-300 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Send question"
                >
                  <MessageSquareText className="h-4 w-4" />
                </button>
              </div>
            </div>
          </form>

          {!isHero && (
            <p className="mt-2 text-center text-xs text-muted-foreground">
              Answers use available résumé and reviewed project context.
              {RESUME_URL && <>{" · "}<a href={RESUME_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 transition-colors hover:text-foreground">View résumé</a></>}
            </p>
          )}
        </div>
      </motion.div>
    );
  }
);
