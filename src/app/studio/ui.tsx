"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useActionState, useState } from "react";
import { authClient } from "@/lib/auth-client";
import type { ActionState } from "./actions";

export function StudioTabs() {
  const path = usePathname();
  const tabs = [
    ["Games", "/studio", path === "/studio" || /^\/studio\/(?!profile)/.test(path)],
    ["Profile", "/studio/profile", path.startsWith("/studio/profile")],
    ["Build", "/build", false],
  ] as const;
  return (
    <nav aria-label="Studio" className="flex gap-1 rounded-[12px] border border-line bg-card p-1 self-start">
      {tabs.map(([label, href, on]) => (
        <Link key={href} href={href} aria-current={on ? "page" : undefined} className={`rounded-[9px] px-4 py-2 text-sm font-semibold no-underline ${on ? "bg-ink text-onink" : "text-ink2 hover:text-ink"}`}>{label}</Link>
      ))}
    </nav>
  );
}

export function SignOut() {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-white btn-sm"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await authClient.signOut();
        window.location.href = "/";
      }}
    >
      Sign out
    </button>
  );
}

/** A form that runs one Studio action and shows how it went. */
export function ActionForm(props: {
  action: (s: ActionState, f: FormData) => Promise<ActionState>;
  fields: Record<string, string | number>;
  label: string;
  busyLabel?: string;
  className?: string;
  confirm?: string;
  children?: React.ReactNode;
}) {
  const [state, run, pending] = useActionState(props.action, null);
  return (
    <form
      action={run}
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        if (props.confirm && !window.confirm(props.confirm)) e.preventDefault();
      }}
    >
      {Object.entries(props.fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={String(v)} />)}
      {props.children}
      <button disabled={pending} className={props.className ?? "btn btn-sm self-start"}>{pending ? props.busyLabel ?? "One sec…" : props.label}</button>
      {state?.error && <p role="alert" className="rounded-[12px] bg-[#ffe1de] px-3 py-2 text-sm font-semibold text-[#8a1c14]">{state.error}</p>}
      {state?.ok && <p role="status" className="rounded-[12px] bg-[#e4f7d0] px-3 py-2 text-sm font-semibold text-[#1f4d00]">{state.ok}</p>}
    </form>
  );
}

export function CopyLink({ url, label = "Copy link" }: { url: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-soft btn-sm"
      onClick={async () => {
        try { await navigator.clipboard.writeText(url); setDone(true); setTimeout(() => setDone(false), 1800); } catch { window.prompt("Copy this link", url); }
      }}
    >
      {done ? "Copied" : label}
    </button>
  );
}
