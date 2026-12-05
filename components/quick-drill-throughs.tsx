import Link from "@/components/persona-link";

export function QuickDrillThroughs({ titleId, items, className = "" }: {
  titleId: string;
  items: { label: string; value: number | null; note: string; tone: string; href: string }[];
  className?: string;
}) {
  return <section className={`discovery-overview-panel overview-quick-drill-throughs ${className}`} aria-labelledby={titleId}>
    <header><h2 id={titleId}>Quick Drill Throughs</h2></header>
    <div className="discovery-overview-metrics">{items.map(tile =>
      <Link key={tile.label} prefetch={false} href={tile.href} className={`discovery-overview-metric tone-${tile.tone}`}>
        <strong>{tile.value === null ? "—" : tile.value.toLocaleString("en-AU")}</strong>
        <div><span>{tile.label}</span><small>{tile.note}</small></div>
        <span aria-hidden="true">&#8594;</span>
      </Link>
    )}</div>
  </section>;
}
