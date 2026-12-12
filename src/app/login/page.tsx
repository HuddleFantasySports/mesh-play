"use client";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

// Shown when a creator connects MESH to their AI app. After signing in, the
// OAuth client plugin continues the pending authorization automatically.
export default function LoginPage() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = mode === "in"
      ? await authClient.signIn.email({ email, password })
      : await authClient.signUp.email({ email, password, name: name || email.split("@")[0] });
    setBusy(false);
    if (res.error) return setError(res.error.message ?? "That didn't work. Check your email and password.");
    const data = res.data as { url?: string; redirect?: boolean } | null;
    window.location.href = data?.url ?? "/build";
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-4 py-8">
      <div>
        <span className="font-[family-name:var(--font-display)] text-2xl tracking-wide text-white/70">MESH GAMES</span>
        <h1 className="font-[family-name:var(--font-display)] text-5xl leading-[0.9]">{mode === "in" ? "Sign in" : "Create your account"}</h1>
        <p className="mt-2 text-white/70">Sign in so your AI can build games in your MESH account.</p>
      </div>
      <form onSubmit={submit} className="flex flex-col gap-3">
        {mode === "up" && (
          <label className="flex flex-col gap-1 text-sm">Name
            <input id="name" value={name} onChange={(e) => setName(e.target.value)} className="rounded-xl bg-white/10 px-3 py-3 text-base" autoComplete="name" />
          </label>
        )}
        <label className="flex flex-col gap-1 text-sm">Email
          <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="rounded-xl bg-white/10 px-3 py-3 text-base" autoComplete="email" />
        </label>
        <label className="flex flex-col gap-1 text-sm">Password
          <input id="password" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="rounded-xl bg-white/10 px-3 py-3 text-base" autoComplete={mode === "in" ? "current-password" : "new-password"} />
        </label>
        {error && <p role="alert" className="text-sm text-[#ff8a7a]">{error}</p>}
        <button disabled={busy} className="rounded-full bg-white px-5 py-3 font-semibold text-black disabled:opacity-50">
          {busy ? "One sec…" : mode === "in" ? "Sign in" : "Create account"}
        </button>
      </form>
      <button type="button" onClick={() => setMode(mode === "in" ? "up" : "in")} className="text-sm text-white/70 underline-offset-4 hover:underline">
        {mode === "in" ? "New to MESH? Create an account" : "Have an account? Sign in"}
      </button>
    </main>
  );
}
