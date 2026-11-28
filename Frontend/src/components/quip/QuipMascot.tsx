"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, ChevronRight, Lock, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { QuipIcon, type QuipState } from "./QuipIcon";

export type { QuipState } from "./QuipIcon";

const STATE_COPY: Record<QuipState, string> = {
  idle: "Curious about something?",
  listening: "I’m listening…",
  searching: "Following the evidence…",
  speaking: "Building a grounded answer…",
  celebrating: "New insight unlocked",
};

const STATE_LABEL: Record<QuipState, string> = {
  idle: "ready",
  listening: "listening",
  searching: "retrieving",
  speaking: "answering",
  celebrating: "discovered",
};

interface QuipMascotProps {
  state?: QuipState;
  size?: "sm" | "md" | "lg";
  showBubble?: boolean;
  className?: string;
  onClick?: () => void;
}

const SIZES = {
  sm: "h-10 w-10",
  md: "h-16 w-16",
  lg: "h-24 w-24 sm:h-28 sm:w-28",
};

function MascotBody({ state, size }: { state: QuipState; size: keyof typeof SIZES }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.span
      className={cn(
        "quip-mascot relative inline-flex shrink-0 items-center justify-center",
        SIZES[size]
      )}
      animate={reduceMotion ? undefined :
        state === "searching"
          ? { y: [0, -3, 0], rotate: [-1.5, 1.5, -1.5] }
          : state === "celebrating"
            ? { y: [0, -7, 0], rotate: [0, -4, 4, 0] }
            : { y: [0, -2, 0] }
      }
      transition={{
        duration: state === "celebrating" ? 0.75 : 3.6,
        repeat: Infinity,
        ease: "easeInOut",
      }}
    >
      <QuipIcon
        state={state}
        variant="character"
        className="h-full w-full drop-shadow-[0_8px_7px_rgba(15,29,34,0.16)]"
      />
    </motion.span>
  );
}

export function QuipMascot({
  state = "idle",
  size = "md",
  showBubble = false,
  className,
  onClick,
}: QuipMascotProps) {
  const reduceMotion = useReducedMotion();
  const body = <MascotBody state={state} size={size} />;

  return (
    <div className={cn("inline-flex items-center gap-3", className)}>
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          className="rounded-full outline-none ring-primary/50 transition-transform hover:scale-105 focus-visible:ring-2"
          aria-label="Ask about the work"
        >
          {body}
        </button>
      ) : (
        body
      )}

      {showBubble && (
        <motion.div
          key={state}
          initial={reduceMotion ? false : { opacity: 0, x: -5, scale: 0.96 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          className="relative rounded-2xl rounded-bl-md border border-border/80 bg-card/85 px-3.5 py-2 text-left shadow-sm backdrop-blur"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            Guide · {STATE_LABEL[state]}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
            {STATE_COPY[state]}
          </p>
        </motion.div>
      )}
    </div>
  );
}

export function QuipMark({
  state = "idle",
  className,
}: {
  state?: QuipState;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "flex h-7 w-8 shrink-0 items-center justify-center text-primary",
        className
      )}
      aria-hidden="true"
    >
      <QuipIcon state={state} className="h-full w-full" />
    </span>
  );
}

export function QuipProgress({
  discoveries,
  state,
  onSelectQuest,
}: {
  discoveries: number;
  state: QuipState;
  onSelectQuest: (question: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const levels = [
    {
      name: "Curious",
      at: 0,
      description: "Start asking about the work.",
    },
    {
      name: "Explorer",
      at: 1,
      description: "Follow the first piece of evidence.",
    },
    {
      name: "Deep diver",
      at: 3,
      description: "Connect projects, roles and decisions.",
    },
    {
      name: "System sleuth",
      at: 5,
      description: "Trace how production systems were built.",
    },
    {
      name: "Architect",
      at: 8,
      description: "See the patterns behind the engineering.",
    },
    {
      name: "Trailblazer",
      at: 12,
      description: "You explored the full portfolio trail.",
    },
  ];
  const quests = [
    {
      label: "Projects",
      question: "Which projects should I explore?",
    },
    {
      label: "Approach",
      question: "How were the hard problems solved?",
    },
    {
      label: "Experience",
      question: "What experience backs this work?",
    },
  ];
  const levelIndex = levels.reduce(
    (current, item, index) => (discoveries >= item.at ? index : current),
    0
  );
  const level = levels[levelIndex];
  const nextLevel = levels[levelIndex + 1];
  const progress = nextLevel
    ? ((discoveries - level.at) / (nextLevel.at - level.at)) * 100
    : 100;
  const remaining = nextLevel ? Math.max(nextLevel.at - discoveries, 0) : 0;

  useEffect(() => {
    if (!open) return;

    function closeOnOutsideClick(event: MouseEvent) {
      if (!panelRef.current?.contains(event.target as Node)) setOpen(false);
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return (
    <div
      ref={panelRef}
      data-quip-anchor="trail"
      className="group relative z-50"
    >
      <motion.button
        type="button"
        onClick={() => setOpen((value) => !value)}
        whileHover={{ y: -1, scale: 1.015 }}
        whileTap={{ scale: 0.98 }}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={cn(
          "relative flex min-h-10 items-center gap-2 rounded-full border bg-card/75 px-3 py-1.5 text-left shadow-sm backdrop-blur transition-colors hover:border-primary/55 hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
          open ? "border-primary/60" : "border-border/70"
        )}
      >
        <Sparkles className="h-4 w-4 text-primary" />
        <div className="hidden min-w-24 sm:block">
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="font-medium text-foreground">{level.name}</span>
            <span className="font-mono text-muted-foreground">
              {nextLevel ? `${discoveries}/${nextLevel.at}` : `${discoveries} found`}
            </span>
          </div>
          <div className="mt-1 h-1 overflow-hidden rounded-full bg-secondary">
            <motion.div
              className="h-full rounded-full bg-primary"
              animate={{ width: `${Math.min(Math.max(progress, 0), 100)}%` }}
              transition={{ type: "spring", stiffness: 180, damping: 24 }}
            />
          </div>
        </div>
        <ChevronRight
          className={cn(
            "hidden h-3 w-3 text-muted-foreground transition-transform sm:block",
            open && "rotate-90"
          )}
        />
        <span className="sr-only">
          Open discovery trail. Current level: {level.name}. {discoveries} discoveries.
        </span>

        <span className="pointer-events-none absolute right-0 top-[calc(100%+0.45rem)] hidden whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-xs text-background opacity-0 shadow-lg transition-opacity group-hover:opacity-100 lg:block">
          Open discovery trail
        </span>
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Discovery trail"
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="absolute right-0 top-[calc(100%+0.75rem)] w-[min(21rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-border bg-card/95 text-left shadow-[0_24px_80px_-28px_rgba(15,29,34,0.35)] backdrop-blur-xl"
          >
            <div className="border-b border-border/70 bg-primary/[0.055] px-4 py-3.5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/25 bg-background/75 text-primary">
                    <Sparkles className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold">Discovery trail</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Every grounded answer unlocks a discovery.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                  aria-label="Close discovery trail"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 rounded-xl border border-primary/15 bg-background/70 p-3">
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                      Current level
                    </p>
                    <p className="mt-0.5 text-base font-semibold">{level.name}</p>
                  </div>
                  <p className="font-mono text-xs text-muted-foreground">
                    {discoveries} {discoveries === 1 ? "discovery" : "discoveries"}
                  </p>
                </div>
                <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-secondary">
                  <motion.div
                    className="h-full rounded-full bg-primary"
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(Math.max(progress, 0), 100)}%` }}
                    transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                  />
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {nextLevel
                    ? `${remaining} more ${remaining === 1 ? "discovery" : "discoveries"} to unlock ${nextLevel.name}.`
                    : "Full trail completed. You found the whole story."}
                </p>
              </div>
            </div>

            <div className="max-h-[min(26rem,65vh)] overflow-y-auto px-4 py-3.5">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Milestones
              </p>
              <div className="mt-2 space-y-1">
                {levels.map((item, index) => {
                  const unlocked = discoveries >= item.at;
                  const current = index === levelIndex;
                  return (
                    <div
                      key={item.name}
                      className={cn(
                        "flex items-start gap-2.5 rounded-xl px-2.5 py-2",
                        current && "bg-primary/[0.07]"
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border",
                          unlocked
                            ? "border-primary/30 bg-primary/10 text-primary"
                            : "border-border bg-secondary/60 text-muted-foreground"
                        )}
                      >
                        {unlocked ? <Check className="h-3 w-3" /> : <Lock className="h-2.5 w-2.5" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-3">
                          <p className={cn("text-xs font-medium", !unlocked && "text-muted-foreground")}>{item.name}</p>
                          <span className="font-mono text-xs text-muted-foreground">{item.at}</span>
                        </div>
                        <p className="mt-0.5 text-xs leading-4 text-muted-foreground">{item.description}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="my-3 h-px bg-border/70" />

              <div className="flex items-center gap-1.5">
                <Sparkles className="h-3 w-3 text-primary" />
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Pick the next quest
                </p>
              </div>
              <div className="mt-2 grid gap-1.5">
                {quests.map((quest) => (
                  <button
                    key={quest.label}
                    type="button"
                    onClick={() => {
                      onSelectQuest(quest.question);
                      setOpen(false);
                    }}
                    className="group/quest flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-background/60 px-3 py-2.5 text-left transition-all hover:border-primary/50 hover:bg-primary/[0.045]"
                  >
                    <span>
                      <span className="block text-xs font-semibold text-primary">{quest.label}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">{quest.question}</span>
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-hover/quest:translate-x-0.5 group-hover/quest:text-primary" />
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
