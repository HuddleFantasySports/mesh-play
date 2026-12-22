import { allForPages } from "@/lib/home";
import { SiteFooter } from "../SiteHeader";
import { Explore } from "./Explore";

export const metadata = { title: "Play · MESH", description: "Every sports game on MESH. Free, no account needed." };
export const revalidate = 60;

export default async function PlayAll() {
  const games = await allForPages().catch(() => []);
  return (
    <>
      <main className="page9">
        <h1 className="h1">Play</h1>
        <p className="lede">Find a game and play a quick round for free.</p>
        <Explore games={games} />
      </main>
      <SiteFooter />
    </>
  );
}
