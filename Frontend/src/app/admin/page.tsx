"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  FileText,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  ShieldCheck,
  UploadCloud,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { QuipIcon } from "@/components/quip/QuipIcon";

type AuthState = "checking" | "locked" | "authenticated";

type ResumeVersion = {
  id: string;
  original_filename: string;
  status: string;
  chunk_count: number;
  created_at: string;
  activated_at: string | null;
};

function errorMessage(value: unknown, fallback: string): string {
  if (
    value &&
    typeof value === "object" &&
    "error" in value &&
    typeof value.error === "string"
  ) {
    return value.error;
  }
  return fallback;
}

export default function AdminPage() {
  const [authState, setAuthState] = useState<AuthState>("checking");
  const [configured, setConfigured] = useState(true);
  const [pin, setPin] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [resume, setResume] = useState<ResumeVersion | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [success, setSuccess] = useState("");
  const [statusLoading, setStatusLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadResume = useCallback(async () => {
    setStatusLoading(true);
    try {
      const response = await fetch("/api/admin/resume", { cache: "no-store" });
      const body = await response.json();
      if (response.status === 401) {
        setAuthState("locked");
        return;
      }
      if (!response.ok) throw new Error(errorMessage(body, "Could not load résumé status."));
      setResume(body.resume ?? null);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "Could not load résumé status.");
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/session", { cache: "no-store" })
      .then((response) => response.json())
      .then((body) => {
        if (!active) return;
        setConfigured(Boolean(body.configured));
        setAuthState(body.authenticated ? "authenticated" : "locked");
        if (body.authenticated) void loadResume();
      })
      .catch(() => {
        if (active) setAuthState("locked");
      });
    return () => {
      active = false;
    };
  }, [loadResume]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoginBusy(true);
    setLoginError("");
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(errorMessage(body, "Could not sign in."));
      setPin("");
      setAuthState("authenticated");
      await loadResume();
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : "Could not sign in.");
    } finally {
      setLoginBusy(false);
    }
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    setResume(null);
    setSelectedFile(null);
    setSuccess("");
    setUploadError("");
    setAuthState("locked");
  }

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedFile) return;
    setUploadBusy(true);
    setUploadError("");
    setSuccess("");

    const form = new FormData();
    form.set("file", selectedFile);
    try {
      const response = await fetch("/api/admin/resume", {
        method: "POST",
        body: form,
      });
      const body = await response.json();
      if (response.status === 401) {
        setAuthState("locked");
        throw new Error("Your admin session expired. Sign in again.");
      }
      if (!response.ok) throw new Error(errorMessage(body, "Upload failed."));
      setResume(body.resume);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setSuccess("New résumé published. Future questions now use this RAG version.");
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setUploadBusy(false);
    }
  }

  return (
    <div className="ph-no-capture portfolio-shell min-h-screen bg-background text-foreground">
      <header className="flex min-h-[4.5rem] items-center justify-between border-b border-border bg-background/85 px-4 backdrop-blur-xl sm:px-6 lg:px-10">
        <Link href="/" className="group flex items-center gap-3" aria-label="Return to portfolio">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary shadow-sm transition-transform group-hover:-rotate-3">
            <QuipIcon className="h-7 w-7" />
          </span>
          <span className="leading-tight">
            <span className="block text-sm font-semibold">Portfolio admin</span>
            <span className="block text-xs text-muted-foreground">Manage résumé</span>
          </span>
        </Link>
        <div className="flex items-center gap-2">
          {authState === "authenticated" && (
            <button
              type="button"
              onClick={logout}
              className="flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          )}
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto flex min-h-[calc(100dvh-4.5rem)] w-full max-w-4xl items-center px-4 py-10 sm:px-6">
        {authState === "checking" ? (
          <div className="flex w-full items-center justify-center gap-3 text-sm text-muted-foreground" role="status">
            <LoaderCircle className="h-5 w-5 animate-spin text-primary" />
            Checking admin session…
          </div>
        ) : authState === "locked" ? (
          <section className="mx-auto w-full max-w-md rounded-3xl border border-border bg-card/90 p-6 shadow-[0_24px_80px_-38px_rgba(15,29,34,0.30)] backdrop-blur sm:p-8">
            <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <LockKeyhole className="h-5 w-5" />
            </div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Portfolio tools</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-[-0.04em]">Private admin</h1>
            <p className="mt-3 text-base leading-7 text-muted-foreground">
              Sign in to publish a new résumé and rebuild the portfolio knowledge base.
            </p>

            <form onSubmit={login} className="mt-7 space-y-4">
              <div>
                <label htmlFor="admin-pin" className="mb-2 block text-sm font-medium">
                  Admin PIN
                </label>
                <input
                  id="admin-pin"
                  type="password"
                  inputMode="numeric"
                  autoComplete="current-password"
                  value={pin}
                  onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 6))}
                  className="h-12 w-full rounded-xl border border-border bg-background px-4 text-base tracking-[0.24em] outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10"
                  placeholder="••••••"
                  required
                  autoFocus
                />
              </div>
              {(!configured || loginError) && (
                <p className="text-sm leading-6 text-red-600 dark:text-red-400" role="alert">
                  {!configured ? "Admin environment variables are not configured." : loginError}
                </p>
              )}
              <button
                type="submit"
                disabled={loginBusy || !pin || !configured}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-foreground px-4 text-sm font-medium text-background transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {loginBusy && <LoaderCircle className="h-4 w-4 animate-spin" />}
                Unlock admin
              </button>
            </form>
          </section>
        ) : (
          <div className="w-full space-y-5">
            <section className="rounded-3xl border border-border bg-card/90 p-6 shadow-[0_24px_80px_-42px_rgba(15,29,34,0.26)] backdrop-blur sm:p-8">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <UploadCloud className="h-5 w-5" />
                  </div>
                  <h1 className="text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
                    Publish a new résumé
                  </h1>
                  <p className="mt-3 max-w-xl text-base leading-7 text-muted-foreground">
                    Upload a text-based PDF. It will be extracted, chunked, embedded, stored privately, and activated for future portfolio conversations.
                  </p>
                  <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
                    Reviewed project stories are maintained separately, so a résumé update keeps them available in chat.
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300">
                  <ShieldCheck className="h-4 w-4" />
                  Private session
                </div>
              </div>

              <form onSubmit={upload} className="mt-8 space-y-4">
                <input
                  ref={fileInputRef}
                  id="resume-file"
                  type="file"
                  accept="application/pdf,.pdf"
                  className="sr-only"
                  onChange={(event) => {
                    setSelectedFile(event.target.files?.[0] ?? null);
                    setUploadError("");
                    setSuccess("");
                  }}
                />
                <label
                  htmlFor="resume-file"
                  className="flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-background/60 px-6 py-8 text-center transition hover:border-primary hover:bg-primary/[0.03] focus-within:border-primary"
                >
                  {selectedFile ? (
                    <>
                      <FileText className="mb-3 h-7 w-7 text-primary" />
                      <span className="font-medium">{selectedFile.name}</span>
                      <span className="mt-1 text-sm text-muted-foreground">
                        {(selectedFile.size / 1024 / 1024).toFixed(2)} MB · select another PDF
                      </span>
                    </>
                  ) : (
                    <>
                      <UploadCloud className="mb-3 h-7 w-7 text-muted-foreground" />
                      <span className="font-medium">Choose your latest résumé</span>
                      <span className="mt-1 text-sm text-muted-foreground">PDF only · maximum 5 MB</span>
                    </>
                  )}
                </label>

                <button
                  type="submit"
                  disabled={!selectedFile || uploadBusy}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-foreground px-5 text-sm font-medium text-background transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
                >
                  {uploadBusy ? (
                    <>
                      <LoaderCircle className="h-4 w-4 animate-spin" />
                      Extracting, embedding and publishing…
                    </>
                  ) : (
                    "Publish résumé"
                  )}
                </button>
              </form>

              <div className="mt-5 min-h-6" aria-live="polite">
                {success && (
                  <p className="flex items-start gap-2 text-sm leading-6 text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    {success}
                  </p>
                )}
                {uploadError && (
                  <p className="text-sm leading-6 text-red-600 dark:text-red-400" role="alert">
                    {uploadError}
                  </p>
                )}
              </div>
            </section>

            <section className="rounded-2xl border border-border bg-card/75 p-5 backdrop-blur sm:p-6">
              <h2 className="text-base font-semibold">Active RAG version</h2>
              {statusLoading ? (
                <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                  Loading current version…
                </p>
              ) : resume ? (
                <dl className="mt-4 grid gap-4 sm:grid-cols-3">
                  <div>
                    <dt className="text-sm text-muted-foreground">File</dt>
                    <dd className="mt-1 break-words text-sm font-medium">{resume.original_filename}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-muted-foreground">RAG chunks</dt>
                    <dd className="mt-1 text-sm font-medium">{resume.chunk_count}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-muted-foreground">Published</dt>
                    <dd className="mt-1 text-sm font-medium">
                      {new Intl.DateTimeFormat("en-IN", {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: "Asia/Kolkata",
                      }).format(new Date(resume.activated_at ?? resume.created_at))}
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                  No active version was returned. Run the Supabase setup SQL, then publish your first résumé.
                </p>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
