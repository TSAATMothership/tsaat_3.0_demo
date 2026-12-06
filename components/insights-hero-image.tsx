import Image from "next/image";

type InsightsHeroAsset = "software-terrain" | "endpoint-evidence" | "vulnerability-evidence";

export function InsightsHeroImage({ asset, alt }: { asset: InsightsHeroAsset; alt: string }) {
  return <picture>
    <source media="(prefers-reduced-motion: reduce)" srcSet={`/insights-report-art/${asset}.png`} />
    <Image src={`/${asset}.svg`} width={620} height={480} alt={alt} />
  </picture>;
}
