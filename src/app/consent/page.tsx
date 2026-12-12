"use client";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

// The "Allow <AI app> to build games in your MESH account?" screen.
export default function ConsentPage() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function decide(accept: boolean) {
    setBusy(true);
    setError(null);
    const res = await authClient.oauth2.consent({ accept });
    setBusy(false);
    if (res.error) return setError(res.error.message ?? "Something went wrong. Try connecting again from your AI app.");
    const data = res.data as { url?: string; redirect_uri?: string } | null;
    const next = data?.url ?? data?.redirect_uri;
    if (next) window.location.href = next;
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-4 py-8">
      <div>
        <span className="font-[family-name:var(--font-display)] text-2xl tracking-wide text-white/70">MESH GAMES</span>
        <h1 className="font-[family-name:var(--font-display)] text-5xl leading-[0.9]">Connect your AI</h1>
        <p className="mt-2 text-white/70">
          Your AI app is asking to build games in your MESH account. It can create drafts, update your games and publish
          them when you tell it to. You can disconnect any time.
        </p>
      </div>
      {error && <p role="alert" className="text-sm text-[#ff8a7a]">{error}</p>}
      <div className="flex flex-col gap-2">
        <button disabled={busy} onClick={() => decide(true)} className="rounded-full bg-white px-5 py-3 font-semibold text-black disabled:opacity-50">Allow</button>
        <button disabled={busy} onClick={() => decide(false)} className="rounded-full bg-white/10 px-5 py-3 font-semibold disabled:opacity-50">Cancel</button>
      </div>
    </main>
  );
}
