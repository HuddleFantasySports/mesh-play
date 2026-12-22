/** A draft preview: V9's player on its own, with a bar saying what this is. */
export function GameStage(props: { title: string; label: string; banner?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex h-dvh flex-col bg-bg">
      {props.banner}
      <header className="pbar shrink-0"><span className="ttl"><h1 className="truncate font-semibold">{props.title}</h1><small>{props.label}</small></span></header>
      <main className="stage flex-1"><div className="dbwrap">{props.children}</div></main>
    </div>
  );
}
