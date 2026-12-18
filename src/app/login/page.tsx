"use client";
import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Logo } from "../SiteHeader";
import { BirthFields } from "../age/BirthFields";
import { checkAgeAction, saveAgeAction } from "../age/actions";

// Shown when a creator connects MESH to their AI app. After signing in, the
// OAuth client plugin continues the pending authorization automatically.
export default function LoginPage() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [tooYoung, setTooYoung] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    if (mode === "up") {
      // Ask before making the account, so nothing is stored for anyone too young.
      const ok = await checkAgeAction(year, month);
      if (!ok.ok) {
        setBusy(false);
        return ok.blocked ? setTooYoung(ok.error) : setError(ok.error);
      }
    }
    const res = mode === "in"
      ? await authClient.signIn.email({ email, password })
      : await authClient.signUp.email({ email, password, name: name || email.split("@")[0] });
    setBusy(false);
    if (res.error) return setError(res.error.message ?? "That didn't work. Check your email and password.");
    if (mode === "up") await saveAgeAction(year, month).catch(() => null); // if this fails, MESH asks again before the first game
    const data = res.data as { url?: string; redirect?: boolean } | null;
    // Back to where they came from (only paths on this site), else the creator's studio.
    const next = new URLSearchParams(window.location.search).get("next");
    window.location.href = data?.url ?? (next && /^\/(?!\/)/.test(next) && !next.includes("\\") ? next : "/studio");
  }

  if (tooYoung) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 px-4 py-8">
        <Logo />
        <div className="card flex flex-col gap-4 !rounded-[28px] !p-7" role="status">
          <h1 className="d text-[30px]">Thanks for checking</h1>
          <p className="text-ink2">{tooYoung}</p>
          <Link href="/" className="btn self-start">Play games</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 px-4 py-8">
      <Logo />
      <div className="card flex flex-col gap-5 !rounded-[28px] !p-7">
      <div className="flex flex-col gap-2">
        <h1 className="d text-[34px]">{mode === "in" ? "Sign in to MESH" : "Create your account"}</h1>
        <p className="text-ink2">Sign in to build games with your AI and see how they’re doing.</p>
      </div>
      <form onSubmit={submit} className="flex flex-col gap-3">
        {mode === "up" && (
          <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink2">Name
            <input id="name" value={name} onChange={(e) => setName(e.target.value)} className="field text-ink" autoComplete="name" />
          </label>
        )}
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink2">Email
          <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="field text-ink" autoComplete="email" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink2">Password
          <input id="password" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="field text-ink" autoComplete={mode === "in" ? "current-password" : "new-password"} />
        </label>
        {mode === "up" && <BirthFields month={month} year={year} onMonth={setMonth} onYear={setYear} />}
        {error && <p role="alert" className="rounded-[14px] bg-[#ffe1de] px-3.5 py-2.5 text-sm font-semibold text-[#8a1c14]">{error}</p>}
        <button disabled={busy} className="btn mt-1 !h-14 text-base">
          {busy ? "One sec…" : mode === "in" ? "Sign in" : "Create account"}
        </button>
      </form>
      <button type="button" onClick={() => setMode(mode === "in" ? "up" : "in")} className="text-sm font-bold underline underline-offset-4">
        {mode === "in" ? "New to MESH? Create an account" : "Have an account? Sign in"}
      </button>
      </div>
    </main>
  );
}
