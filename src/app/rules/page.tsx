import Link from "next/link";
import { SiteFooter, SiteHeader } from "../SiteHeader";

export const metadata = { title: "What's allowed on MESH", description: "The rules for games on MESH, and what happens when something breaks them." };

const NOT_ALLOWED: [string, string][] = [
  ["Sexual content or nudity", "Including anything sexual involving real people, and anything at all involving minors."],
  ["Hate, harassment or bullying", "Games that attack people for who they are, or that target a real person, a team's fans or a group to mock or threaten them."],
  ["Violence or graphic content", "Gore, threats, or anything that glorifies hurting people."],
  ["Someone's personal information", "Addresses, phone numbers, private photos or anything else a person hasn't made public, about athletes or anyone else."],
  ["Spam, scams or misleading games", "Fake prizes, asking players for passwords or payment, links that pretend to be something else, or games built only to farm plays."],
  ["Someone else's work", "Copying another creator's game, or using logos, photos or other material you don't have the right to use."],
  ["Breaking the law", "Gambling with real money, selling things that aren't legal to sell, or anything else that's against the law."],
];

export default function RulesPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 pt-6">
        <header className="flex flex-col gap-3">
          <span className="eyebrow">MESH rules</span>
          <h1 className="d text-[clamp(40px,6vw,64px)]">What&rsquo;s allowed on MESH</h1>
          <p className="text-lg text-ink2">MESH games are for sports fans of every age. Make them as fun, hard, nerdy and opinionated as you like. Keep them fair to the people who play them and the people they&rsquo;re about.</p>
        </header>

        <section className="card flex flex-col gap-4">
          <h2 className="d text-[24px]">Not allowed in any game</h2>
          <ul className="flex flex-col gap-3">
            {NOT_ALLOWED.map(([t, d]) => (
              <li key={t} className="flex flex-col gap-0.5 border-t border-line pt-3 first:border-0 first:pt-0">
                <span className="font-semibold">{t}</span>
                <span className="text-[15px] text-ink2">{d}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="card flex flex-col gap-3">
          <h2 className="d text-[24px]">Fine, and encouraged</h2>
          <p className="text-[15px] text-ink2">Trivia and stats about real players and teams from public information. Hot takes and rivalries, as long as the game is about the sport and not attacking people. Games for your own league, chapter or group chat.</p>
        </section>

        <section className="card flex flex-col gap-3">
          <h2 className="d text-[24px]">Who can make games</h2>
          <p className="text-[15px] text-ink2">Anyone can play, no account needed. To make games you need to be 13 or older, and 18 or older to get paid for them. MESH asks every creator for their birth month and year once, and uses it only to check age.</p>
        </section>

        <section className="card flex flex-col gap-3">
          <h2 className="d text-[24px]">Reporting a game</h2>
          <p className="text-[15px] text-ink2">Every game has a <strong className="text-ink">Report</strong> button next to its name. MESH reviews every report, and the creator never sees who sent one. If several people report something serious, the game is hidden right away while MESH takes a look.</p>
        </section>

        <section className="card flex flex-col gap-3">
          <h2 className="d text-[24px]">What MESH does</h2>
          <ul className="flex list-disc flex-col gap-2 pl-5 text-[15px] text-ink2">
            <li>MESH can take a game down. Its link, previews and data turn off, and the creator sees why in MESH Studio. It can&rsquo;t be changed or published again while it&rsquo;s down.</li>
            <li>MESH can remove a cover image and turn off image uploads for a game.</li>
            <li>For serious or repeated breaks, MESH can suspend an account. A suspended account can&rsquo;t sign in, and all its games come down.</li>
            <li>If MESH got it wrong, contact the MESH team and we&rsquo;ll look again.</li>
          </ul>
        </section>
        <p className="text-[13px] text-ink2">These rules can change as MESH grows. <Link href="/" className="font-semibold text-ink">Back to games</Link></p>
      </main>
      <SiteFooter />
    </>
  );
}
