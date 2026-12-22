import { allForPages, creatorsForPages, homeForPages } from "@/lib/home";
import { HomeView } from "./home/HomeView";
import { SiteFooter } from "./SiteHeader";

export const revalidate = 60;

export default async function Home() {
  const [s, all, creators] = await Promise.all([
    homeForPages().catch(() => ({ top: [], lineup: [], popular: [], fresh: [] })),
    allForPages().catch(() => []),
    creatorsForPages().catch(() => []),
  ]);
  return (
    <>
      <HomeView s={s} all={all} creators={creators} />
      <SiteFooter />
    </>
  );
}
