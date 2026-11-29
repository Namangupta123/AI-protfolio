"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useChat } from "@ai-sdk/react";
import { TextStreamChatTransport, UIMessage, isTextUIPart } from "ai";
import { LayoutGroup, MotionConfig } from "framer-motion";
import { Plus } from "lucide-react";
import { MessageList } from "@/components/chat/MessageList";
import { BottomBar } from "@/components/chat/BottomBar";
import {
  QuipProgress,
  type QuipState,
} from "@/components/quip/QuipMascot";
import { QuipCompanion } from "@/components/quip/QuipCompanion";
import { QuipIcon } from "@/components/quip/QuipIcon";
import { useQuipVisibility } from "@/components/quip/QuipVisibility";
import { PortfolioHeader } from "@/components/projects/PortfolioHeader";
import { ProjectCard } from "@/components/projects/ProjectCard";
import { PortfolioFooter } from "@/components/projects/PortfolioFooter";
import { projects, relatedProjects } from "@/lib/projects";
import {
  BLOCKED_MESSAGE,
  NO_CONTEXT_MESSAGE,
  stripSuggestionPayload,
} from "@/lib/chat-messages";
import { useBackendReadiness } from "@/lib/use-backend-readiness";
import { capturePortfolioEvent } from "@/lib/analytics";
import { focusGuideRecovery, OPEN_GUIDE_CHAT_EVENT } from "@/lib/guide-events";

type StoredEntry = {
  role: "you" | "ai";
  text: string;
  id: string;
  timestamp: number;
};

type StoredSuggestions = { messageId: string; items: string[] };

const SUGGESTIONS_KEY = "chatSuggestions";

const STARTER_QUESTIONS = [
  "Which projects should I explore?",
  "How were the hard problems solved?",
  "What experience backs this work?",
];
const MOBILE_STARTER_LABELS = ["Explore projects", "Hard problems", "Experience"];
const HAS_DRAFT_PROJECTS = projects.some((project) => !project.published);
const QuipHero3D = dynamic(() => import("@/components/quip/QuipHero3D").then((module) => module.QuipHero3D), { ssr: false });

function getOrCreateChatId(): string {
  let id = sessionStorage.getItem("chatId");
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem("chatId", id);
  }
  return id;
}

function loadSession(): {
  messages: UIMessage[];
  timestamps: Record<string, number>;
} {
  try {
    const raw = sessionStorage.getItem("chatMessages");
    if (!raw) return { messages: [], timestamps: {} };

    const entries: StoredEntry[] = JSON.parse(raw);
    const timestamps: Record<string, number> = {};
    const messages: UIMessage[] = entries.map((entry) => {
      timestamps[entry.id] = entry.timestamp;
      const text =
        entry.role === "ai"
          ? stripSuggestionPayload(entry.text)
          : entry.text;
      return {
        id: entry.id,
        role: entry.role === "you" ? "user" : "assistant",
        content: text,
        parts: [{ type: "text" as const, text }],
      };
    });

    return { messages, timestamps };
  } catch {
    return { messages: [], timestamps: {} };
  }
}

function saveSession(
  messages: UIMessage[],
  timestamps: Record<string, number>
) {
  try {
    const entries: StoredEntry[] = messages.map((message) => ({
      id: message.id,
      role: message.role === "user" ? "you" : "ai",
      text:
        message.role === "assistant"
          ? stripSuggestionPayload(
              message.parts
                .filter(isTextUIPart)
                .map((part) => part.text)
                .join("")
            )
          : message.parts
              .filter(isTextUIPart)
              .map((part) => part.text)
              .join(""),
      timestamp: timestamps[message.id] ?? Date.now(),
    }));

    sessionStorage.setItem("chatMessages", JSON.stringify(entries));
  } catch {
    // Storage may be full or unavailable.
  }
}

function saveSuggestions(value: StoredSuggestions | null) {
  try {
    if (value) {
      sessionStorage.setItem(SUGGESTIONS_KEY, JSON.stringify(value));
    } else {
      sessionStorage.removeItem(SUGGESTIONS_KEY);
    }
  } catch {
    // Storage may be full or unavailable.
  }
}

function loadSuggestions(
  lastMessageId: string | undefined
): StoredSuggestions | null {
  try {
    const raw = sessionStorage.getItem(SUGGESTIONS_KEY);
    if (!raw || !lastMessageId) return null;

    const parsed = JSON.parse(raw) as Partial<StoredSuggestions>;
    if (
      parsed.messageId !== lastMessageId ||
      !Array.isArray(parsed.items)
    ) {
      return null;
    }

    const items = parsed.items.filter(
      (suggestion): suggestion is string => typeof suggestion === "string"
    );

    return items.length > 0
      ? { messageId: parsed.messageId, items }
      : null;
  } catch {
    return null;
  }
}

export default function Home() {
  const { visible, setVisible } = useQuipVisibility();
  const [input, setInput] = useState("");
  const [heroInView, setHeroInView] = useState(true);
  const [workReached, setWorkReached] = useState(false);
  const [chatHighlighted, setChatHighlighted] = useState(false);
  const [timestamps, setTimestamps] = useState<Record<string, number>>({});
  const [suggestions, setSuggestions] =
    useState<StoredSuggestions | null>(null);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  const { readiness, wakeBackend: warmBackend, markBackendReady } = useBackendReadiness();

  const composerRef = useRef<HTMLTextAreaElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const workRef = useRef<HTMLElement>(null);
  const suggestionsAbortRef = useRef<AbortController | null>(null);
  const prevStatusRef = useRef("ready");
  const chatHighlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [chatId] = useState<string>(() =>
    typeof window !== "undefined" ? getOrCreateChatId() : ""
  );

  const {
    messages,
    sendMessage,
    status,
    error,
    regenerate,
    setMessages,
  } = useChat({
    transport: new TextStreamChatTransport({ api: "/api/chat" }),
    id: chatId,
  });

  useEffect(() => {
    const {
      messages: restored,
      timestamps: restoredTimestamps,
    } = loadSession();

    if (restored.length > 0) {
      setMessages(restored);
      setTimestamps(restoredTimestamps);

      const last = restored[restored.length - 1];
      if (last?.role === "assistant") {
        const saved = loadSuggestions(last.id);
        if (saved) setSuggestions(saved);
      }
    }

    setSessionReady(true);
    // Restore once after hydration.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    if (
      messages.length > 0 &&
      status !== "streaming" &&
      status !== "submitted"
    ) {
      saveSession(messages, timestamps);
    }
  }, [messages, status, timestamps]);

  useEffect(() => {
    if (status === "streaming") {
      markBackendReady();
    }
  }, [status, markBackendReady]);

  useEffect(() => {
    const previousStatus = prevStatusRef.current;
    prevStatusRef.current = status;

    if (status === "submitted") {
      suggestionsAbortRef.current?.abort();
      setSuggestions(null);
      saveSuggestions(null);
      setSuggestionsLoading(false);
      return;
    }

    if (
      status !== "ready" ||
      (previousStatus !== "streaming" &&
        previousStatus !== "submitted")
    ) {
      return;
    }

    const lastMessage = messages[messages.length - 1];
    if (!lastMessage || lastMessage.role !== "assistant") return;

    const answer = stripSuggestionPayload(
      lastMessage.parts
        .filter(isTextUIPart)
        .map((part) => part.text)
        .join("")
    ).trim();

    if (
      !answer ||
      answer === BLOCKED_MESSAGE ||
      answer === NO_CONTEXT_MESSAGE
    ) {
      return;
    }

    const userTexts = messages
      .filter((message) => message.role === "user")
      .map((message) =>
        message.parts
          .filter(isTextUIPart)
          .map((part) => part.text)
          .join("")
          .trim()
      )
      .filter(Boolean);

    const question = userTexts[userTexts.length - 1];
    if (!question) return;

    const controller = new AbortController();
    suggestionsAbortRef.current?.abort();
    suggestionsAbortRef.current = controller;
    setSuggestionsLoading(true);

    fetch("/api/suggestions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question, answer, asked: userTexts }),
      signal: controller.signal,
    })
      .then((response) =>
        response.ok ? response.json() : { suggestions: [] }
      )
      .then((data: { suggestions?: unknown }) => {
        if (controller.signal.aborted) return;

        const items = Array.isArray(data.suggestions)
          ? data.suggestions.filter(
              (suggestion): suggestion is string =>
                typeof suggestion === "string"
            )
          : [];

        const next =
          items.length > 0
            ? { messageId: lastMessage.id, items }
            : null;

        setSuggestions(next);
        saveSuggestions(next);
        setSuggestionsLoading(false);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setSuggestionsLoading(false);
      });
  }, [status, messages]);

  useEffect(
    () => () => suggestionsAbortRef.current?.abort(),
    []
  );

  useEffect(() => () => {
    if (chatHighlightTimerRef.current) clearTimeout(chatHighlightTimerRef.current);
  }, []);

  const hasChat = messages.length > 0;
  useEffect(() => {
    if (!sessionReady || hasChat || !heroRef.current) return;
    const observer = new IntersectionObserver(([entry]) => setHeroInView(entry.isIntersecting), { threshold: 0 });
    observer.observe(heroRef.current);
    return () => observer.disconnect();
  }, [sessionReady, hasChat]);
  useEffect(() => {
    if (!sessionReady || hasChat || !workRef.current) return;
    let frame = 0;
    function update() {
      frame = 0;
      const top = workRef.current?.getBoundingClientRect().top;
      if (top !== undefined) setWorkReached(top <= window.innerHeight - 96);
    }
    function scheduleUpdate() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    update();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    return () => {
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [sessionReady, hasChat]);
  const isDisabled =
    status === "submitted" || status === "streaming";
  const discoveries = messages.filter((message) => {
    if (message.role !== "assistant") return false;
    const text = message.parts
      .filter(isTextUIPart)
      .map((part) => part.text)
      .join("")
      .trim();
    return text && text !== BLOCKED_MESSAGE && text !== NO_CONTEXT_MESSAGE;
  }).length;
  const quipState: QuipState =
    status === "submitted"
      ? "searching"
      : status === "streaming"
        ? "speaking"
        : suggestionsLoading
          ? "celebrating"
          : input.trim()
            ? "listening"
            : "idle";
  const lastUser = [...messages].reverse().find((message) => message.role === "user");
  const lastQuestion = lastUser?.parts.filter(isTextUIPart).map((part) => part.text).join("") ?? "";
  const work = relatedProjects(lastQuestion);

  function submit(text: string, entryPoint: "composer" | "starter" = "composer") {
    const trimmed = text.trim();
    if (!trimmed || isDisabled) return;

    capturePortfolioEvent("portfolio_question_submitted", {
      surface: hasChat ? "conversation" : "hero",
      entry_point: entryPoint,
    });
    warmBackend();
    sendMessage({ text: trimmed });
    setInput("");
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    submit(input);
  }

  function handleStarterQuestion(question: string) {
    setInput(question);
    warmBackend();
    requestAnimationFrame(() => composerRef.current?.focus());
  }

  function scrollToSelectedWork(event: React.MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !workRef.current) return;
    event.preventDefault();
    if (window.location.hash !== "#selected-work") {
      window.history.pushState(null, "", "#selected-work");
    }
    workRef.current.focus({ preventScroll: true });
    workRef.current.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "start",
    });
  }

  function startNewConversation() {
    suggestionsAbortRef.current?.abort();
    setMessages([]);
    setTimestamps({});
    setSuggestions(null);
    setSuggestionsLoading(false);
    setInput("");
    saveSuggestions(null);

    try {
      sessionStorage.removeItem("chatMessages");
    } catch {
      // Storage may be unavailable.
    }

    requestAnimationFrame(() => composerRef.current?.focus());
  }

  function focusMainChat() {
    const composer = composerRef.current;
    if (!composer) return;

    if (!hasChat) {
      setChatHighlighted(true);
      if (chatHighlightTimerRef.current) clearTimeout(chatHighlightTimerRef.current);
      chatHighlightTimerRef.current = setTimeout(() => setChatHighlighted(false), 1600);
    }

    warmBackend();
    composer.focus({ preventScroll: true });
    composer.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "center",
    });
  }

  function handleHeaderAsk() {
    const workBounds = workRef.current?.getBoundingClientRect();
    const selectedWorkInView = workBounds &&
      workBounds.top <= window.innerHeight - 96 &&
      workBounds.bottom > 72;
    if (!hasChat && selectedWorkInView) {
      window.dispatchEvent(new Event(OPEN_GUIDE_CHAT_EVENT));
      return;
    }
    focusMainChat();
  }

  return (
    <MotionConfig reducedMotion="user">
      <LayoutGroup>
        <div className="portfolio-shell min-h-dvh text-foreground">
          <PortfolioHeader onHome={hasChat ? startNewConversation : undefined} onAsk={handleHeaderAsk} />
          {sessionReady && hasChat ? (
            <main className="mx-auto w-full max-w-7xl px-4 pb-24 pt-7 sm:px-6 sm:pt-10 lg:px-10">
              <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Conversation</p>
                  <h1 className="mt-2 text-3xl font-semibold tracking-[-0.055em] sm:text-4xl">Follow the work.</h1>
                </div>
                <div className="flex items-center gap-2">
                  <div data-quip-anchor="trail">
                    <QuipProgress discoveries={discoveries} state={quipState} onSelectQuest={handleStarterQuestion} />
                  </div>
                  <button type="button" onClick={startNewConversation} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                    <Plus className="h-4 w-4" /> New conversation
                  </button>
                </div>
              </div>
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(18rem,0.8fr)] lg:items-start">
                <section className="flex h-[min(76dvh,780px)] min-h-[540px] flex-col overflow-hidden rounded-[1.75rem] border border-border bg-card shadow-[0_25px_70px_-55px_rgba(15,29,34,0.48)]">
                  <div className="flex items-center gap-3 border-b border-border px-5 py-4 sm:px-7">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary"><QuipIcon state={quipState} className="h-7 w-7" /></span>
                    <div>
                      <h2 className="text-sm font-semibold">Your guide</h2>
                      <p className="text-xs text-muted-foreground">Projects, experience, and decisions</p>
                    </div>
                  </div>
                  <MessageList messages={messages} status={status} error={error} regenerate={regenerate} timestamps={timestamps} suggestions={suggestions?.items ?? []} suggestionsMessageId={suggestions?.messageId ?? null} suggestionsLoading={suggestionsLoading} onSelectSuggestion={submit} readiness={readiness} />
                  <BottomBar ref={composerRef} input={input} setInput={setInput} onSubmit={handleSubmit} disabled={isDisabled} mode="conversation" readiness={readiness} onIntent={warmBackend} />
                </section>
                <aside className="lg:sticky lg:top-6">
                  <div className="rounded-[1.75rem] border border-border bg-secondary/45 p-5 sm:p-6">
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{work.label}</p>
                    <h2 className="mt-3 text-2xl font-semibold leading-tight tracking-[-0.045em]">Take a closer look.</h2>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">These project pages are curated separately from the chat answer, so you can inspect what has been reviewed.</p>
                    <div className="mt-5 grid gap-3">
                      {work.items.map((project) => <ProjectCard key={project.slug} project={project} compact />)}
                    </div>
                    <Link href="/projects" className="mt-5 inline-flex min-h-10 items-center text-sm font-semibold text-primary underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">See all work</Link>
                  </div>
                </aside>
              </div>
            </main>
          ) : (
            <main>
              <section ref={heroRef} className="hero-ambient border-b border-border/70">
                <div className="hero-screen mx-auto grid w-full max-w-7xl gap-6 px-4 py-7 sm:gap-9 sm:px-6 sm:py-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:items-center lg:gap-10 lg:px-10 lg:py-5">
                <div className="max-w-xl">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Naman Gupta · Software engineer</p>
                  <h1 className="mt-4 text-[2.75rem] font-semibold leading-[0.98] tracking-[-0.07em] sm:mt-5 sm:text-6xl xl:text-7xl">I turn ideas into useful software.</h1>
                  <p className="mt-4 max-w-lg text-base leading-6 text-muted-foreground sm:mt-5 sm:text-lg sm:leading-7">I build across AI, web, and developer tools. Explore selected work and the decisions behind it.</p>
                  <div className="mt-5 flex flex-wrap items-center gap-4 sm:mt-6">
                    <Link href="/projects" className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Explore projects</Link>
                    {process.env.NEXT_PUBLIC_RESUME_URL && <a href={process.env.NEXT_PUBLIC_RESUME_URL} target="_blank" rel="noopener noreferrer" className="hidden min-h-11 items-center text-sm font-semibold text-foreground underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary sm:inline-flex">View résumé</a>}
                  </div>
                  <a href="#selected-work" onClick={scrollToSelectedWork} className="mt-8 hidden w-fit text-sm font-medium text-muted-foreground underline underline-offset-4 transition-colors hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:inline-flex">Scroll to selected work ↓</a>
                </div>
                <div className={`coastal-stage relative overflow-hidden rounded-[2rem] border border-[#A9D0C2]/20 p-4 shadow-[0_35px_80px_-45px_rgba(8,29,34,0.7)] motion-safe:transition-shadow motion-safe:duration-500 sm:p-7 lg:p-7 ${chatHighlighted ? "ring-2 ring-[#A9D0C2]/80" : ""}`}>
                  <div className="pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
                  <div className="relative flex min-h-28 items-center justify-between gap-2 sm:min-h-40">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-[0.17em] text-[#A9D0C2]">Your guide</p>
                      <h2 className="mt-3 text-3xl font-semibold leading-[1.05] tracking-[-0.055em] text-[#EEF4F1] sm:text-[2.65rem]">Ask Quip.</h2>
                      <p className="mt-2 text-base font-medium leading-snug tracking-[-0.02em] text-[#A9D0C2] sm:text-lg">Small braces. Big answers.</p>
                    </div>
                    {visible && <div className="relative"><QuipHero3D state={quipState} active={heroInView} onInteract={warmBackend} /><button type="button" onClick={() => { setVisible(false); focusGuideRecovery(); }} className="absolute right-0 top-0 rounded-lg px-2 py-1 text-xs text-[#B1C4C1] transition-colors hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#A9D0C2]" aria-label="Hide the guide">Hide</button></div>}
                  </div>
                  <p className="relative mt-3 max-w-lg text-sm leading-6 text-[#B1C4C1]">Ask about my projects, experience, or the decisions behind them.</p>
                  <div className="relative mt-4" data-quip-anchor="composer">
                    <BottomBar ref={composerRef} input={input} setInput={setInput} onSubmit={handleSubmit} disabled={isDisabled} mode="hero" readiness={readiness} onIntent={warmBackend} />
                  </div>
                  <div className="relative mt-3 flex flex-wrap gap-2 sm:grid sm:grid-cols-3">
                    {STARTER_QUESTIONS.map((question, index) => (
                      <button key={question} type="button" onClick={() => submit(question, "starter")} aria-label={question} className="min-h-10 rounded-full border border-[#A9D0C2]/20 bg-white/[0.045] px-3 py-1.5 text-left text-sm font-medium leading-5 text-[#EEF4F1] transition-colors hover:border-[#A9D0C2]/55 hover:bg-white/[0.08] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A9D0C2] sm:min-h-[4.5rem] sm:rounded-xl sm:py-2.5 sm:text-[0.82rem]"><span className="sm:hidden">{MOBILE_STARTER_LABELS[index]}</span><span className="hidden sm:inline">{question}</span></button>
                    ))}
                  </div>
                  <p className="relative mt-2 text-xs leading-5 text-[#B1C4C1]">Answers use reviewed project stories and any available résumé context.</p>
                </div>
                </div>
              </section>
              <section ref={workRef} id="selected-work" tabIndex={-1} className="scroll-mt-20 bg-card/45 md:scroll-mt-4">
                <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-10 lg:py-20">
                  <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_20rem] sm:items-end">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Selected work</p>
                      <h2 className="mt-3 text-4xl font-semibold tracking-[-0.06em] sm:text-5xl">Start with a project.</h2>
                    </div>
                    <p className="text-sm leading-7 text-muted-foreground">{HAS_DRAFT_PROJECTS ? "Three case study outlines are in place. Verified stories and artifacts will fill them as they are approved." : "Explore the system designs, decisions, and outcomes behind three selected projects."}</p>
                  </div>
                  <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{projects.map((project) => <ProjectCard key={project.slug} project={project} />)}</div>
                </div>
              </section>
            </main>
          )}
          <PortfolioFooter />
          {!hasChat && <QuipCompanion state={quipState} onAsk={submit} onOpen={warmBackend} prompts={STARTER_QUESTIONS} restingVisible={workReached} />}
        </div>
      </LayoutGroup>
    </MotionConfig>
  );
}
