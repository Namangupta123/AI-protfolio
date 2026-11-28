"use client";

import { UIMessage, isTextUIPart } from "ai";
import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { User, AlertCircle, RefreshCw } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { QuipIcon } from "@/components/quip/QuipIcon";
import type { BackendReadiness } from "@/lib/chat-readiness";
import { stripSuggestionPayload } from "@/lib/chat-messages";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface MessageListProps {
  messages: UIMessage[];
  status: string;
  error: Error | undefined;
  regenerate: () => void;
  timestamps: Record<string, number>;
  suggestions: string[];
  suggestionsMessageId: string | null;
  suggestionsLoading: boolean;
  onSelectSuggestion: (text: string) => void;
  readiness: BackendReadiness;
}

export function MessageList({
  messages,
  status,
  error,
  regenerate,
  timestamps,
  suggestions,
  suggestionsMessageId,
  suggestionsLoading,
  onSelectSuggestion,
  readiness,
}: MessageListProps) {
  const isWaiting = status === "submitted";
  const bottomRef = useRef<HTMLDivElement>(null);
  const previousCount = useRef(messages.length);

  useEffect(() => {
    if (messages.length > previousCount.current) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
    previousCount.current = messages.length;
  }, [messages.length]);

  return (
    <div
      data-quip-anchor="answer"
      className="flex min-h-0 flex-1 flex-col overflow-hidden"
    >
      <ScrollArea className="min-h-0 flex-1 px-3 py-6 sm:px-6 sm:py-8">
        <div
          className="flex flex-col gap-6 sm:gap-8 max-w-2xl mx-auto"
          aria-live="polite"
          aria-atomic="false"
        >
          <AnimatePresence>
            {messages.map((msg, i) => (
              <ChatBubble
                key={msg.id}
                message={msg}
                timestamp={timestamps[msg.id]}
                addTopMargin={i > 0 && messages[i - 1].role !== msg.role}
                isLatestAssistantMessage={i === messages.length - 1 && msg.role === "assistant"}
                isStreaming={status === "streaming"}
                suggestions={suggestionsMessageId === msg.id ? suggestions : []}
                suggestionsLoading={suggestionsLoading}
                onSelectSuggestion={onSelectSuggestion}
              />
            ))}
            {isWaiting && (
              <TypingIndicator key="typing" readiness={readiness} />
            )}
          </AnimatePresence>
          <div ref={bottomRef} aria-hidden="true" />
        </div>
      </ScrollArea>

      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="flex items-center justify-between px-4 py-2 bg-destructive/10 border-t border-destructive/20 text-destructive text-xs max-w-2xl mx-auto w-full"
          >
            <span className="flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5" />
              Something went wrong. Please try again after some time.
            </span>
            <button
              onClick={regenerate}
              className="flex items-center gap-1 hover:text-foreground transition-colors font-mono"
            >
              <RefreshCw className="w-3 h-3" />
              retry
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function formatTimestamp(ts: number): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZoneName: "short",
  }).format(new Date(ts));
}

function ChatBubble({
  message,
  timestamp,
  addTopMargin,
  isLatestAssistantMessage,
  isStreaming,
  suggestions,
  suggestionsLoading,
  onSelectSuggestion,
}: {
  message: UIMessage;
  timestamp?: number;
  addTopMargin?: boolean;
  isLatestAssistantMessage: boolean;
  isStreaming: boolean;
  suggestions: string[];
  suggestionsLoading: boolean;
  onSelectSuggestion: (text: string) => void;
}) {
  const isUser = message.role === "user";
  const textParts = message.parts.filter(isTextUIPart);
  const fullText = textParts.map((p) => p.text).join("");
  const cleanText = isUser ? fullText : stripSuggestionPayload(fullText);
  const showSuggestions =
    !isUser &&
    isLatestAssistantMessage &&
    !isStreaming &&
    (suggestionsLoading || suggestions.length > 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      className={`group flex items-end gap-3 ${isUser ? "flex-row-reverse" : "flex-row"} ${addTopMargin ? "mt-2" : ""}`}
    >
      <div
        className={`shrink-0 flex items-center justify-center w-7 h-7 rounded-full border ${
          isUser
            ? "border-foreground bg-foreground text-background"
            : "border-primary/20 bg-primary/10 text-primary"
        }`}
      >
        {isUser ? (
          <User className="w-3.5 h-3.5" />
        ) : (
          <QuipIcon className="h-4 w-4" />
        )}
      </div>

      <div className="flex min-w-0 flex-col">
        <div className={`flex items-end gap-2 ${isUser ? "flex-row" : ""}`}>
          {isUser && timestamp && (
            <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-150 text-xs text-muted-foreground whitespace-nowrap shrink-0">
              {formatTimestamp(timestamp)}
            </span>
          )}
          <div
            className={`max-w-[90%] rounded-2xl text-base leading-7 sm:max-w-[82%] ${
              isUser
                ? "bg-foreground px-4 py-3 text-background"
                : "px-1 py-1 text-foreground"
            }`}
          >
            {isUser ? (
              fullText
            ) : (
              <>
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                  p: ({ children }) => <p className="mb-1 last:mb-0">{children}</p>,
                  pre: ({ children }) => (
                    <pre className="bg-background/60 rounded p-2 text-xs overflow-x-auto my-1.5 font-mono">
                      {children}
                    </pre>
                  ),
                  code: ({ children, className }) =>
                    className ? (
                      <code className="font-mono text-xs">{children}</code>
                    ) : (
                      <code className="bg-background/60 px-1 py-0.5 rounded text-xs font-mono">
                        {children}
                      </code>
                    ),
                  ul: ({ children }) => (
                    <ul className="list-disc list-inside space-y-0.5 my-1">{children}</ul>
                  ),
                  ol: ({ children }) => (
                    <ol className="list-decimal list-inside space-y-0.5 my-1">{children}</ol>
                  ),
                  strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
                  a: ({ href, children }) => (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary underline underline-offset-2 hover:text-primary"
                    >
                      {children}
                    </a>
                  ),
                  }}
                >
                  {cleanText}
                </ReactMarkdown>
                {isLatestAssistantMessage && isStreaming && (
                  <span className="ml-0.5 inline-block h-3.5 w-px animate-[blink_1s_step-end_infinite] bg-primary align-middle" />
                )}
              </>
            )}
          </div>
        </div>

        {showSuggestions && (
          <div className="mt-3 flex flex-wrap gap-2 max-w-[90%] sm:max-w-[80%] px-1">
            {suggestions.length > 0
              ? suggestions.map((suggestion, i) => (
                  <motion.button
                    key={suggestion}
                    type="button"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, delay: i * 0.07 }}
                    onClick={() => onSelectSuggestion(suggestion)}
                    className="rounded-full border border-border bg-secondary/60 px-3 py-2 text-sm text-foreground transition-colors hover:border-primary hover:text-primary hover:bg-secondary dark:hover:bg-secondary"
                  >
                    {suggestion}
                  </motion.button>
                ))
              : [72, 104, 88].map((w, i) => (
                  <motion.span
                    key={i}
                    aria-hidden="true"
                    className="h-6 rounded-full border border-border bg-secondary/60"
                    style={{ width: w }}
                    animate={{ opacity: [0.4, 0.9, 0.4] }}
                    transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.15 }}
                  />
                ))}
          </div>
        )}

        {!isUser && timestamp && (
          <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-150 text-xs text-muted-foreground text-right mt-1 whitespace-nowrap">
            {formatTimestamp(timestamp)}
          </span>
        )}
      </div>
    </motion.div>
  );
}

function TypingIndicator({
  readiness,
}: {
  readiness: BackendReadiness;
}) {
  const copy =
    readiness === "ready"
      ? "thinking across projects and experience"
      : "connecting to the knowledge base";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="flex items-end gap-3"
    >
      <div className="shrink-0 flex items-center justify-center w-8 h-8 rounded-xl border border-primary/20 bg-primary/10 text-primary">
        <QuipIcon className="h-5 w-5" />
      </div>
      <div className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-sm">
        <div className="flex gap-1" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="h-1.5 w-1.5 rounded-full bg-primary"
              animate={{ opacity: [0.25, 1, 0.25], y: [0, -2, 0] }}
              transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.15 }}
            />
          ))}
        </div>
        <span className="text-xs text-muted-foreground">I’m {copy}</span>
      </div>
    </motion.div>
  );
}
