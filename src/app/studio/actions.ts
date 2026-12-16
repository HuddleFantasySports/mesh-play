"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { clearProfile, saveProfile } from "@/lib/creators";
import { deleteGame, GameError, publishGame, restoreVersion, unpublishGame } from "@/lib/games";
import { currentUser } from "@/lib/session";

// Studio's buttons. Each one checks who is signed in and that the game is theirs (ownedGame) before doing anything.

export type ActionState = { ok?: string; error?: string } | null;

async function signedIn() {
  const u = await currentUser();
  if (!u) throw new GameError("You've been signed out. Sign in again and retry.");
  return u;
}

async function attempt(fn: () => Promise<string>): Promise<ActionState> {
  try {
    return { ok: await fn() };
  } catch (e) {
    if (e instanceof GameError) return { error: e.message };
    console.error(e);
    return { error: "Something went wrong on our side. Try again in a moment." };
  }
}

const refresh = (gameId?: string) => {
  revalidatePath("/studio");
  if (gameId) revalidatePath(`/studio/${gameId}`);
  revalidatePath("/");
};

/** After a change the page re-renders without the button that was pressed, so the result travels in the URL. */
async function andShow(gameId: string, run: () => Promise<ActionState>, done: string) {
  const r = await run();
  if (r?.ok) redirect(`/studio/${gameId}?done=${done}`);
  return r;
}

export async function goLive(_: ActionState, form: FormData): Promise<ActionState> {
  return andShow(String(form.get("gameId")), () => attempt(async () => {
    const u = await signedIn();
    const gameId = String(form.get("gameId"));
    const expect = { version: Number(form.get("version")), data: JSON.parse(String(form.get("data") ?? "{}")) as Record<string, number> };
    const g = await publishGame(u.id, gameId, expect);
    refresh(gameId);
    return `${g.title} is live.`;
  }), "live");
}

export async function takeOffline(_: ActionState, form: FormData): Promise<ActionState> {
  return andShow(String(form.get("gameId")), () => attempt(async () => {
    const u = await signedIn();
    const gameId = String(form.get("gameId"));
    const g = await unpublishGame(u.id, gameId);
    refresh(gameId);
    return `${g.title} is offline.`;
  }), "offline");
}

export async function restore(_: ActionState, form: FormData): Promise<ActionState> {
  return andShow(String(form.get("gameId")), () => attempt(async () => {
    const u = await signedIn();
    const gameId = String(form.get("gameId"));
    const v = Number(form.get("version"));
    const g = await restoreVersion(u.id, gameId, v);
    refresh(gameId);
    return `Restored version ${v} as version ${g.version}.`;
  }), `restored-${Number(form.get("version"))}`);
}

export async function removeGame(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await attempt(async () => {
    const u = await signedIn();
    const gameId = String(form.get("gameId"));
    if (String(form.get("confirm") ?? "").trim().toLowerCase() !== "delete") throw new GameError('Type "delete" to confirm.');
    const g = await deleteGame(u.id, gameId);
    refresh();
    return g.title;
  });
  if (r?.ok) redirect(`/studio?deleted=${encodeURIComponent(r.ok)}`);
  return r;
}

export async function updateProfile(_: ActionState, form: FormData): Promise<ActionState> {
  return attempt(async () => {
    const u = await signedIn();
    if (form.get("clear") === "1") {
      await clearProfile(u.id);
      revalidatePath("/studio/profile");
      return "Your handle is removed. Your games no longer show a name.";
    }
    const p = await saveProfile(u.id, { handle: String(form.get("handle") ?? ""), bio: String(form.get("bio") ?? "") });
    revalidatePath("/studio/profile");
    revalidatePath(`/u/${p.handle}`);
    return `Saved. Your games now show @${p.handle}.`;
  });
}
