"use server";
import { redirect } from "next/navigation";
import { allowCoverUploads, ban, dismissReports, holdPayouts, isAdmin, releasePayouts, removeCoverImage, restore, takeDown, unban } from "@/lib/admin";
import { GameError } from "@/lib/errors";
import { currentUser } from "@/lib/session";

// The admin pages' buttons. Each one checks again that an admin is signed in, does one thing,
// and comes back to the page it was pressed on with what happened (?done=) or what went wrong (?error=).

const field = (form: FormData, name: string) => String(form.get(name) ?? "");

/** Only a path on this site, so a crafted form can't send an admin elsewhere. */
function backTo(form: FormData) {
  const b = field(form, "back");
  return b.startsWith("/admin") && !b.startsWith("//") ? b : "/admin";
}

async function run(form: FormData, fn: (adminId: string) => Promise<string>): Promise<never> {
  const u = await currentUser();
  if (!u || !isAdmin(u.id)) redirect("/admin");
  const back = backTo(form);
  const sep = back.includes("?") ? "&" : "?";
  let to: string;
  try {
    to = `${back}${sep}done=${encodeURIComponent(await fn(u.id))}`;
  } catch (e) {
    if (!(e instanceof GameError)) console.error(e);
    to = `${back}${sep}error=${encodeURIComponent(e instanceof GameError ? e.message : "Something went wrong. Check the logs and try again.")}`;
  }
  redirect(to);
}

export async function takeDownAction(form: FormData) {
  await run(form, async (a) => {
    const r = await takeDown(a, field(form, "gameId"), field(form, "reason"));
    return r.already ? `"${r.title}" was already taken down.` : `Took down "${r.title}".`;
  });
}

export async function restoreAction(form: FormData) {
  await run(form, async (a) => {
    const r = await restore(a, field(form, "gameId"), field(form, "note"));
    return `Restored "${r.title}" as ${r.status === "published" ? "live" : "a draft"}.`;
  });
}

export async function dismissAction(form: FormData) {
  await run(form, async (a) => {
    const r = await dismissReports(a, field(form, "gameId"), field(form, "note"));
    return `Dismissed ${r.closed} report${r.closed === 1 ? "" : "s"} on "${r.title}".`;
  });
}

export async function removeCoverAction(form: FormData) {
  await run(form, async (a) => {
    const r = await removeCoverImage(a, field(form, "gameId"), field(form, "reason"));
    return `Removed the cover image of "${r.title}" and turned off its uploads.`;
  });
}

export async function allowUploadsAction(form: FormData) {
  await run(form, async (a) => {
    const r = await allowCoverUploads(a, field(form, "gameId"));
    return `Cover uploads are back on for "${r.title}".`;
  });
}

export async function banAction(form: FormData) {
  await run(form, async (a) => {
    if (field(form, "confirm") !== "yes") throw new GameError("Tick the box to confirm the ban.");
    const r = await ban(a, field(form, "userId"), field(form, "reason"));
    return `Banned ${r.email}. ${r.games} game${r.games === 1 ? "" : "s"} taken down.`;
  });
}

export async function unbanAction(form: FormData) {
  await run(form, async (a) => {
    const r = await unban(a, field(form, "userId"), field(form, "note"));
    return `Unbanned. ${r.games} game${r.games === 1 ? "" : "s"} restored.`;
  });
}

export async function holdPayoutsAction(form: FormData) {
  await run(form, async (a) => {
    const r = await holdPayouts(a, field(form, "gameId"), field(form, "reason"));
    return `Payouts for "${r.title}" are on hold.`;
  });
}

export async function releasePayoutsAction(form: FormData) {
  await run(form, async (a) => {
    const r = await releasePayouts(a, field(form, "gameId"), field(form, "note"));
    return `Released the payout hold on "${r.title}".`;
  });
}
