"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUp, EyeOff, Hand, X } from "lucide-react";
import { QuipIcon, type QuipState } from "./QuipIcon";
import { useQuipVisibility } from "./QuipVisibility";
import { capturePortfolioEvent } from "@/lib/analytics";
import { focusGuideRecovery, OPEN_GUIDE_CHAT_EVENT } from "@/lib/guide-events";

type Point = { x: number; y: number };
type SavedPosition = { side: "left" | "right"; y: number };

const POSITION_KEY = "quip-position";
const SIZE = 80;
const EDGE = 10;
const TOP = 84;
const FOOTER_GAP = 12;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function safePoint(point: Point): Point {
  const footerTop = document.querySelector("[data-portfolio-footer]")?.getBoundingClientRect().top ?? Infinity;
  const viewportBottom = window.innerHeight - SIZE - EDGE;
  const maxY = Math.max(TOP, Math.min(viewportBottom, footerTop - SIZE - FOOTER_GAP));
  return {
    x: clamp(point.x, EDGE, Math.max(EDGE, window.innerWidth - SIZE - EDGE)),
    y: clamp(point.y, TOP, maxY),
  };
}

function edgePoint(side: SavedPosition["side"], y: number): Point {
  return safePoint({ x: side === "left" ? EDGE : window.innerWidth - SIZE - EDGE, y });
}

function savedPoint(saved: SavedPosition): Point {
  const travel = Math.max(0, window.innerHeight - SIZE - EDGE - TOP);
  return edgePoint(saved.side, TOP + saved.y * travel);
}

function restorePosition(): SavedPosition {
  try {
    const saved = JSON.parse(localStorage.getItem(POSITION_KEY) ?? "null") as SavedPosition | null;
    if (saved && (saved.side === "left" || saved.side === "right") && Number.isFinite(saved.y)) {
      return { side: saved.side, y: clamp(saved.y, 0, 1) };
    }
  } catch {
    // A saved position is optional.
  }
  return { side: "right", y: 0.95 };
}

function rememberPosition(point: Point): SavedPosition {
  const side = point.x < window.innerWidth / 2 ? "left" : "right";
  const travel = Math.max(1, window.innerHeight - SIZE - EDGE - TOP);
  const saved: SavedPosition = { side, y: clamp((point.y - TOP) / travel, 0, 1) };
  try {
    localStorage.setItem(POSITION_KEY, JSON.stringify(saved));
  } catch {
    // Dragging still works for this page when storage is unavailable.
  }
  return saved;
}

export function QuipCompanion({
  state,
  onAsk,
  onOpen,
  restingVisible = true,
  prompts = ["Which projects should I explore?", "What decisions shaped the projects?"],
}: {
  state: QuipState;
  onAsk: (question: string) => void;
  onOpen?: () => void;
  restingVisible?: boolean;
  prompts?: string[];
}) {
  const { visible, setVisible } = useQuipVisibility();
  const reduceMotion = useReducedMotion();
  const [position, setPosition] = useState<Point | null>(null);
  const [open, setOpen] = useState(false);
  const [summoned, setSummoned] = useState(false);
  const [question, setQuestion] = useState("");
  const [playing, setPlaying] = useState(false);
  const [highFiveId, setHighFiveId] = useState(0);
  const [reaction, setReaction] = useState("");
  const [snapToBoundary, setSnapToBoundary] = useState(false);
  const [viewportWidth, setViewportWidth] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(0);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const positionRef = useRef<Point | null>(null);
  const preferredRef = useRef<SavedPosition>({ side: "right", y: 0.95 });
  const sideRef = useRef<SavedPosition["side"]>("right");
  const pointerRef = useRef<{ id: number; x: number; y: number; start: Point; moved: boolean } | null>(null);
  const suppressClickRef = useRef(false);
  const playTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const highFive = useCallback(() => {
    if (playTimerRef.current) clearTimeout(playTimerRef.current);
    setHighFiveId((id) => id + 1);
    setPlaying(true);
    setReaction("High five! Now, what are you curious about?");
    playTimerRef.current = setTimeout(() => setPlaying(false), 1300);
  }, []);

  const focusAfterClose = useCallback(() => {
    const target = restingVisible
      ? triggerRef.current
      : document.querySelector<HTMLButtonElement>("[data-mobile-ask]");
    requestAnimationFrame(() => target?.focus());
  }, [restingVisible]);

  useEffect(() => {
    function openFromHeader() {
      setVisible(true);
      setSummoned(true);
      setOpen(true);
      highFive();
      onOpen?.();
      capturePortfolioEvent("guide_opened", { entry_point: "header" });
      requestAnimationFrame(() => inputRef.current?.focus());
    }
    window.addEventListener(OPEN_GUIDE_CHAT_EVENT, openFromHeader);
    return () => window.removeEventListener(OPEN_GUIDE_CHAT_EVENT, openFromHeader);
  }, [highFive, onOpen, setVisible]);

  useEffect(() => {
    if (!open && !restingVisible) setSummoned(false);
  }, [open, restingVisible]);

  const updatePosition = useCallback((point: Point, instant = false) => {
    positionRef.current = point;
    setPosition(point);
    setSnapToBoundary(instant);
  }, []);

  useEffect(() => {
    const restored = restorePosition();
    preferredRef.current = restored;
    sideRef.current = restored.side;
    updatePosition(savedPoint(restored), true);
    setViewportWidth(window.innerWidth);
    setViewportHeight(window.innerHeight);
    function onResize() {
      updatePosition(savedPoint(preferredRef.current), true);
      setViewportWidth(window.innerWidth);
      setViewportHeight(window.innerHeight);
    }
    let frame = 0;
    function onScroll() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        updatePosition(savedPoint(preferredRef.current), true);
      });
    }
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [updatePosition]);

  useLayoutEffect(() => {
    if (!open) return;
    const scrollY = window.scrollY;
    const body = document.body;
    const root = document.documentElement;
    const previous = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow,
      rootOverflow: root.style.overflow,
    };
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";
    root.style.overflow = "hidden";
    return () => {
      body.style.position = previous.position;
      body.style.top = previous.top;
      body.style.left = previous.left;
      body.style.right = previous.right;
      body.style.width = previous.width;
      body.style.overflow = previous.overflow;
      root.style.overflow = previous.rootOverflow;
      window.scrollTo(0, scrollY);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    function onPointerDown(event: PointerEvent) {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        focusAfterClose();
      }
      if (event.key !== "Tab") return;
      const controls = [...(panelRef.current?.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled])") ?? [])];
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, focusAfterClose]);

  useEffect(() => {
    if (!visible) setOpen(false);
  }, [visible]);

  useEffect(() => () => {
    if (playTimerRef.current) clearTimeout(playTimerRef.current);
  }, []);

  function startPointer(event: React.PointerEvent<HTMLButtonElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const start = positionRef.current;
    if (!start) return;
    pointerRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY, start, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function movePointer(event: React.PointerEvent<HTMLButtonElement>) {
    const pointer = pointerRef.current;
    if (!pointer || pointer.id !== event.pointerId) return;
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    if (!pointer.moved && Math.hypot(dx, dy) < 6) return;
    pointer.moved = true;
    updatePosition(safePoint({ x: pointer.start.x + dx, y: pointer.start.y + dy }));
  }

  function endPointer(event: React.PointerEvent<HTMLButtonElement>) {
    const pointer = pointerRef.current;
    if (!pointer || pointer.id !== event.pointerId) return;
    pointerRef.current = null;
    if (!pointer.moved) return;
    const current = positionRef.current ?? pointer.start;
    sideRef.current = current.x < window.innerWidth / 2 ? "left" : "right";
    const next = edgePoint(sideRef.current, current.y);
    updatePosition(next);
    preferredRef.current = rememberPosition(next);
    suppressClickRef.current = true;
    window.setTimeout(() => { suppressClickRef.current = false; }, 50);
  }

  function moveWithKeyboard(event: React.KeyboardEvent<HTMLButtonElement>) {
    const current = positionRef.current;
    if (!current) return;
    const side = sideRef.current;
    let next: Point | null = null;
    if (event.key === "ArrowLeft") next = edgePoint("left", current.y);
    if (event.key === "ArrowRight") next = edgePoint("right", current.y);
    if (event.key === "ArrowUp") next = edgePoint(side, current.y - 36);
    if (event.key === "ArrowDown") next = edgePoint(side, current.y + 36);
    if (!next) return;
    event.preventDefault();
    sideRef.current = next.x < window.innerWidth / 2 ? "left" : "right";
    updatePosition(next);
    preferredRef.current = rememberPosition(next);
  }

  function ask(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    onAsk(trimmed);
    setQuestion("");
    setOpen(false);
  }

  if (!visible || !position || (!restingVisible && !summoned)) return null;

  const leftSide = position.x < viewportWidth / 2;
  const spaceBelow = viewportHeight - position.y - SIZE - 24;
  const spaceAbove = position.y - 24;
  const panelBelow = spaceBelow >= 280 || spaceBelow > spaceAbove;
  const panelMaxHeight = Math.max(160, panelBelow ? spaceBelow : spaceAbove);

  return (
    <motion.div
      ref={wrapperRef}
      data-quip-companion
      className="pointer-events-none fixed left-0 top-0 z-40"
      animate={{ x: position.x, y: position.y }}
      initial={false}
      transition={pointerRef.current || snapToBoundary || reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 260, damping: 28 }}
    >
      <button
        ref={triggerRef}
        data-quip-trigger
        type="button"
        onPointerDown={startPointer}
        onPointerMove={movePointer}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        onKeyDown={moveWithKeyboard}
        onClick={() => {
          if (suppressClickRef.current) return;
          if (!open) {
            capturePortfolioEvent("guide_opened");
            onOpen?.();
            highFive();
          } else {
            focusAfterClose();
          }
          setOpen((value) => !value);
        }}
        aria-label={open ? "Close guide chat" : "Give a high five and open guide chat. Drag to move, or use arrow keys."}
        aria-expanded={open}
        aria-controls="quip-companion-panel"
        className="pointer-events-auto relative flex h-20 w-20 touch-none items-center justify-center rounded-full transition-transform motion-safe:hover:-translate-y-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <motion.span
          className="flex items-center justify-center"
          animate={reduceMotion ? undefined : { y: [0, -2, 0] }}
          transition={{ duration: 3.8, repeat: Infinity, ease: "easeInOut" }}
        >
          <QuipIcon state={playing ? "celebrating" : state} highFiveId={highFiveId} variant="character" followPointer className="h-[4.65rem] w-[4.65rem] drop-shadow-[0_8px_7px_rgba(15,29,34,0.16)]" />
        </motion.span>
      </button>

      {open && (
        <section
          ref={panelRef}
          id="quip-companion-panel"
          role="dialog"
          aria-modal="true"
          aria-label="Ask about the work"
          style={{ maxHeight: panelMaxHeight }}
          className={`pointer-events-auto absolute w-[min(21rem,calc(100vw-1.5rem))] overflow-y-auto rounded-[1.4rem] border border-border bg-card p-4 text-foreground shadow-[0_24px_70px_-25px_rgba(15,29,34,0.55)] ${leftSide ? "left-0" : "right-0"} ${panelBelow ? "top-[calc(100%+0.75rem)]" : "bottom-[calc(100%+0.75rem)]"}`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">Curious about the work?</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">Ask about projects, decisions, or experience.</p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
            <button type="button" onClick={() => {
              setVisible(false);
              setOpen(false);
              focusGuideRecovery();
            }} className="flex min-h-8 items-center gap-1 rounded-lg px-2 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" aria-label="Hide guide">
              <EyeOff className="h-3.5 w-3.5" /> Hide
            </button>
            <button type="button" onClick={() => { setOpen(false); focusAfterClose(); }} className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" aria-label="Close guide chat"><X className="h-4 w-4" /></button>
            </div>
          </div>
          <form onSubmit={(event) => { event.preventDefault(); ask(question); }} className="mt-4 flex items-center gap-2 rounded-xl border border-border bg-background p-1.5 focus-within:border-primary/70 focus-within:ring-2 focus-within:ring-primary/15">
            <input ref={inputRef} value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ask about the work…" aria-label="Question about the work" className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm outline-none placeholder:text-muted-foreground" />
            <button type="submit" disabled={!question.trim()} aria-label="Send question" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"><ArrowUp className="h-4 w-4" /></button>
          </form>
          <div className="mt-3 flex flex-wrap gap-2">
            {prompts.slice(0, 2).map((prompt) => (
              <button key={prompt} type="button" onClick={() => ask(prompt)} className="rounded-full border border-border px-3 py-1.5 text-left text-xs font-medium text-foreground hover:border-primary/50 hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{prompt}</button>
            ))}
          </div>
          <div className="mt-3 border-t border-border pt-3">
            <button type="button" onClick={highFive} className="inline-flex min-h-8 items-center gap-2 rounded-lg px-2 text-xs font-medium text-primary hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><Hand className="h-4 w-4" /> Give a high five</button>
            <p aria-live="polite" className="mt-1 min-h-4 px-2 text-xs text-muted-foreground">{reaction}</p>
          </div>
        </section>
      )}
    </motion.div>
  );
}
