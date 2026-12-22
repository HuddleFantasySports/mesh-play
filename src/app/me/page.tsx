import { homeForPages } from "@/lib/home";
import { SiteFooter } from "../SiteHeader";
import { Library } from "./Library";

export const metadata = { title: "My games · MESH", robots: { index: false } };
export const revalidate = 60;

export default async function MePage() {
  const lineup = (await homeForPages().catch(() => null))?.lineup ?? [];
  return (
    <>
      <main className="page9">
        <h1 className="h1">My games</h1>
        <Library lineup={lineup} />
      </main>
      <SiteFooter />
    </>
  );
}
