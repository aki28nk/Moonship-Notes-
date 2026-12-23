"use client";

import { motion } from "framer-motion";
import { ArrowRight, Check, Loader2, Mail, Sparkles, UserRound } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNotes } from "@/lib/store";
import { isUsernameAvailable, uploadAvatar } from "@/lib/api/auth";
import { signInWithGoogle } from "@/lib/supabase/auth";
import { cn, initials } from "@/lib/utils";

/**
 * Client-side gate for the static PWA: shows the auth screen when signed out,
 * the first-time onboarding when the profile is incomplete, and the app once
 * everything is ready. `/share` stays public for token links.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { authStatus } = useNotes();

  if (pathname === "/share" || pathname?.startsWith("/share/")) return <>{children}</>;

  if (authStatus === "loading") {
    return (
      <div className="grid min-h-dvh place-items-center bg-canvas text-chalk-muted">
        <Loader2 className="animate-spin" size={22} />
      </div>
    );
  }
  if (authStatus === "signed-out") return <AuthScreen />;
  if (authStatus === "onboarding") return <OnboardingScreen />;
  return <>{children}</>;
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="dot-grid flex min-h-dvh flex-col justify-center bg-canvas px-5 py-10 text-chalk">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 30 }}
        className="mx-auto w-full max-w-sm"
      >
        {children}
      </motion.div>
    </main>
  );
}

function AuthScreen() {
  const { signIn, signUp, continueAsGuest } = useNotes();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === "signin") {
        await signIn(email.trim(), password);
      } else {
        const needsConfirmation = await signUp(email.trim(), password);
        if (needsConfirmation) {
          setNotice("Check your email to confirm the account, then sign in.");
          setMode("signin");
        }
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell>
      <div className="mb-7 flex flex-col items-center text-center">
        <span className="mb-4 grid size-14 place-items-center rounded-[20px] bg-card-cream text-ink shadow-dock">
          <Sparkles size={24} />
        </span>
        <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.03em]">
          Moonship Notes
        </h1>
        <p className="mt-1.5 text-[14px] text-chalk-muted">
          {mode === "signin" ? "Sign in to open your notes." : "Create an account to start writing."}
        </p>
      </div>

      <form onSubmit={submit} className="rounded-[28px] border border-white/10 bg-surface p-5">
        <label className="mb-3 block">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-chalk-muted">
            Email
          </span>
          <span className="flex items-center gap-2 rounded-2xl border border-white/10 bg-canvas px-3.5 py-3">
            <Mail size={15} className="text-chalk-muted" />
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-chalk-muted/60"
            />
          </span>
        </label>
        <label className="mb-4 block">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-chalk-muted">
            Password
          </span>
          <span className="flex items-center gap-2 rounded-2xl border border-white/10 bg-canvas px-3.5 py-3">
            <UserRound size={15} className="text-chalk-muted" />
            <input
              type="password"
              required
              minLength={6}
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="At least 6 characters"
              className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-chalk-muted/60"
            />
          </span>
        </label>

        {error ? (
          <p role="alert" className="mb-3 rounded-xl bg-[#3a1d1d] px-3 py-2 text-[12px] text-[#ff9d9d]">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p role="status" className="mb-3 rounded-xl bg-[#1d2c22] px-3 py-2 text-[12px] text-[#a7e8bd]">
            {notice}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={busy}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-chalk py-3 text-[14px] font-bold text-canvas transition active:scale-[0.98] disabled:opacity-60"
        >
          {busy ? <Loader2 size={16} className="animate-spin" /> : null}
          {mode === "signin" ? "Sign in" : "Create account"}
          {!busy ? <ArrowRight size={15} /> : null}
        </button>
      </form>

      <button
        type="button"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          setError(null);
          void signInWithGoogle().catch((cause: unknown) => {
            setError(cause instanceof Error ? cause.message : "Google sign-in failed");
            setBusy(false);
          });
        }}
        className="mx-auto mt-3 flex w-full items-center justify-center gap-2 rounded-full border border-white/15 bg-white px-4 py-3 text-[14px] font-bold text-[#1f1f1f] transition active:scale-[0.98] disabled:opacity-60"
      >
        <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden>
          <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.9 2.4 30.4 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.2C12.4 13.4 17.7 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-2.8-.4-4.1H24v8.4h12.8c-.3 2.1-1.7 5.3-4.8 7.4l7.7 6c4.5-4.2 6.8-10.3 6.8-17.7z" />
          <path fill="#FBBC05" d="M10.5 28.6A14.6 14.6 0 0 1 9.7 24c0-1.6.3-3.1.8-4.6l-7.9-6.2A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.2z" />
          <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.1 1.4-4.9 2.4-8.2 2.4-6.3 0-11.6-3.9-13.5-9.9l-7.9 6.2C6.5 42.6 14.6 48 24 48z" />
        </svg>
        Continue with Google
      </button>

      <button
        type="button"
        onClick={() => {
          setMode(mode === "signin" ? "signup" : "signin");
          setError(null);
          setNotice(null);
        }}
        className="mx-auto mt-4 block text-[13px] font-medium text-chalk-muted underline-offset-4 hover:underline"
      >
        {mode === "signin" ? "New here? Create an account" : "Already have an account? Sign in"}
      </button>
      <button
        type="button"
        onClick={continueAsGuest}
        className="mx-auto mt-3 block text-[12px] font-medium text-chalk-muted/70 underline-offset-4 transition hover:text-chalk hover:underline"
      >
        Continue as guest - no account, notes stay on this device
      </button>
    </Shell>
  );
}

function OnboardingScreen() {
  const { profile, saveProfile } = useNotes();
  const [fullName, setFullName] = useState(profile.full_name);
  const [username, setUsername] = useState(profile.username ?? "");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(profile.avatar_url);
  const [available, setAvailable] = useState<boolean | null>(null);
  const [checking, setChecking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const usernameValid = /^[a-z0-9_]{3,20}$/.test(username);

  useEffect(() => {
    return () => {
      if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  useEffect(() => {
    if (!usernameValid) {
      setAvailable(null);
      return;
    }
    let cancelled = false;
    setChecking(true);
    const timer = window.setTimeout(() => {
      void isUsernameAvailable(username)
        .then((free) => {
          if (!cancelled) setAvailable(free);
        })
        .catch(() => {
          if (!cancelled) setAvailable(null);
        })
        .finally(() => {
          if (!cancelled) setChecking(false);
        });
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [username, usernameValid, profile.id]);

  const pickAvatar = (file: File | null) => {
    setAvatarFile(file);
    setPreview(file ? URL.createObjectURL(file) : profile.avatar_url);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || !fullName.trim() || !usernameValid || available === false) return;
    setBusy(true);
    setError(null);
    try {
      const avatarUrl = avatarFile ? await uploadAvatar(profile.id, avatarFile) : profile.avatar_url;
      await saveProfile({ full_name: fullName.trim(), username, avatar_url: avatarUrl });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your profile");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell>
      <div className="mb-6 text-center">
        <h1 className="text-[30px] font-semibold tracking-[-0.03em]">Make it yours</h1>
        <p className="mt-1.5 text-[14px] text-chalk-muted">
          This is how collaborators find and recognise you.
        </p>
      </div>

      <form onSubmit={submit} className="rounded-[28px] border border-white/10 bg-surface p-5">
        <div className="mb-5 flex items-center gap-4">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-full border border-white/15 bg-canvas text-[16px] font-bold text-chalk-muted"
            aria-label="Choose avatar"
          >
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="" className="size-full object-cover" />
            ) : (
              initials(fullName || "Moonship")
            )}
            <span className="absolute inset-x-0 bottom-0 bg-black/55 py-0.5 text-[9px] font-semibold uppercase tracking-wide">
              Edit
            </span>
          </button>
          <div>
            <p className="text-[14px] font-semibold">Profile photo</p>
            <p className="text-[12px] text-chalk-muted">Optional - a PNG or JPG works best.</p>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => pickAvatar(event.target.files?.[0] ?? null)}
          />
        </div>

        <label className="mb-3 block">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-chalk-muted">
            Display name
          </span>
          <input
            required
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            placeholder="Alex Rivera"
            className="w-full rounded-2xl border border-white/10 bg-canvas px-3.5 py-3 text-[15px] outline-none placeholder:text-chalk-muted/60 focus:border-white/25"
          />
        </label>

        <label className="mb-4 block">
          <span className="mb-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.12em] text-chalk-muted">
            Username
            {usernameValid ? (
              <span className={cn("normal-case tracking-normal", available === false ? "text-[#ff9d9d]" : "text-[#a7e8bd]")}>
                {checking ? "Checking…" : available === false ? "Taken" : available ? "Available" : ""}
              </span>
            ) : null}
          </span>
          <span className="flex items-center rounded-2xl border border-white/10 bg-canvas px-3.5 py-3 focus-within:border-white/25">
            <span className="mr-0.5 text-[15px] text-chalk-muted">@</span>
            <input
              required
              value={username}
              onChange={(event) =>
                setUsername(event.target.value.replace(/[^a-zA-Z0-9_]/g, "").toLowerCase().slice(0, 20))
              }
              placeholder="alexr"
              className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-chalk-muted/60"
            />
            {usernameValid && available ? <Check size={15} className="text-[#a7e8bd]" /> : null}
          </span>
          <span className="mt-1 block text-[11px] text-chalk-muted">
            3-20 characters, letters, numbers and underscores.
          </span>
        </label>

        {error ? (
          <p role="alert" className="mb-3 rounded-xl bg-[#3a1d1d] px-3 py-2 text-[12px] text-[#ff9d9d]">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={busy || !fullName.trim() || !usernameValid || available === false}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-chalk py-3 text-[14px] font-bold text-canvas transition active:scale-[0.98] disabled:opacity-50"
        >
          {busy ? <Loader2 size={16} className="animate-spin" /> : null}
          Start writing
          {!busy ? <ArrowRight size={15} /> : null}
        </button>
      </form>
    </Shell>
  );
}
