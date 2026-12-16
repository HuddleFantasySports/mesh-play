import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { creatorPage } from "@/lib/creators";
import { HANDLE } from "@/lib/handle";
import { GameTile, playsLabel } from "../../GameTile";
import { SiteFooter, SiteHeader } from "../../SiteHeader";

export const revalidate = 60;

type Props = { params: Promise<{ handle: string }> };

const load = async (handle: string) => (HANDLE.test(handle.toLowerCase()) ? creatorPage(handle) : null);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await load((await params).handle).catch(() => null);
  if (!c) return { title: "Creator not found · MESH" };
  return { title: `@${c.handle} · MESH`, description: c.bio || `Sports games by @${c.handle} on MESH.` };
}

export default async function CreatorPage({ params }: Props) {
  const c = await load((await params).handle);
  if (!c) notFound();
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-5xl flex-col gap-8 px-4 pt-6">
        <header className="flex flex-wrap items-center gap-5">
          <span aria-hidden="true" className="d grid h-20 w-20 place-items-center rounded-full bg-lime text-[34px] uppercase">{c.handle[0]}</span>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <h1 className="d text-[clamp(36px,5.4vw,64px)]">@{c.handle}</h1>
            {c.bio && <p className="max-w-xl text-ink2">{c.bio}</p>}
            <span className="text-sm font-bold">{c.games.length} {c.games.length === 1 ? "game" : "games"} · {playsLabel(c.totalPlays)}</span>
          </div>
        </header>
        {c.games.length === 0 ? (
          <p className="card text-ink2">No live games yet.</p>
        ) : (
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {c.games.map((g) => <li key={g.id}><GameTile g={g} /></li>)}
          </ul>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
