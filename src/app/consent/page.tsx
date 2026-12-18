"use client";
import { useEffect, useState } from "react";
import { ageStatusAction } from "../age/actions";
import { authClient } from "@/lib/auth-client";
import { Logo } from "../SiteHeader";

// The "Allow <AI app> to build games in your MESH account?" screen.
export default function ConsentPage() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { data: session } = authClient.useSession();
  // Creators answer the age question before connecting an AI app; it comes back here after.
  useEffect(() => {
    void ageStatusAction().then((s) => {
      if (s === "missing") window.location.href = `/age?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
    });
  }, []);

  // Games are saved under whoever signs in here, so make the account obvious and easy to change.
  async function switchAccount() {
    setBusy(true);
    await authClient.signOut();
    window.location.href = `/login${window.location.search}`;
  }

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
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 px-4 py-8">
      <Logo />
      <div className="card flex flex-col gap-5 !rounded-[28px] !p-7">
      <div className="flex flex-col gap-2">
        <h1 className="d text-[34px]">Connect your AI</h1>
        <p className="text-ink2">
          Your AI app is asking to build games in your MESH account. It can create drafts, update your games and publish
          them when you tell it to. You can disconnect any time.
        </p>
      </div>
      {session?.user && (
        <p className="rounded-[16px] bg-surf px-4 py-3 text-sm">
          Signed in as <strong>{session.user.name}</strong> ({session.user.email}). Your games will be saved to this account.{" "}
          <button type="button" disabled={busy} onClick={switchAccount} className="font-bold underline underline-offset-4">Not you?</button>
        </p>
      )}
      {error && <p role="alert" className="rounded-[14px] bg-[#ffe1de] px-3.5 py-2.5 text-sm font-semibold text-[#8a1c14]">{error}</p>}
      <div className="flex flex-col gap-2">
        <button disabled={busy} onClick={() => decide(true)} className="btn btn-lime !h-14 text-base">Allow</button>
        <button disabled={busy} onClick={() => decide(false)} className="btn btn-soft !h-14 text-base">Cancel</button>
      </div>
      </div>
    </main>
  );
}
