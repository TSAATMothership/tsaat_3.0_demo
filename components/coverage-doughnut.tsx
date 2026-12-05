"use client";

import type { ReactNode } from "react";
import Link from "@/components/persona-link";
import { usePersonaAccess } from "@/components/persona-provider";

export type CoverageStatus = "compliant" | "nonCompliant" | "unknown";

type CoverageCounts = Record<CoverageStatus, number> & {
  total: number;
  percent: number | null;
  inapplicable?: number;
};

const number = (value: number) => value.toLocaleString("en-AU");
const defaultLabels = { compliant: "Compliant", nonCompliant: "Non-compliant", unknown: "Unknown" };

function doughnutSlice(start: number, end: number) {
  const point = (fraction: number, radius: number) => {
    const angle = fraction * Math.PI * 2 - Math.PI / 2;
    return `${50 + radius * Math.cos(angle)} ${50 + radius * Math.sin(angle)}`;
  };
  const middle = (start + end) / 2;
  return `M ${point(start, 49)} A 49 49 0 0 1 ${point(middle, 49)} A 49 49 0 0 1 ${point(end, 49)}
    L ${point(end, 39)} A 39 39 0 0 0 ${point(middle, 39)} A 39 39 0 0 0 ${point(start, 39)} Z`;
}

export function CoverageDoughnut({ label, counts, note, assessmentHrefs, inapplicableHref, titleId, className, action, children,
  labels = defaultLabels, emptyLabel = "No assessments" }: {
  label: string;
  counts: CoverageCounts;
  note: string;
  assessmentHrefs?: Record<CoverageStatus, string>;
  labels?: { compliant: string; nonCompliant: string; unknown?: string };
  emptyLabel?: string;
  inapplicableHref?: string;
  titleId?: string;
  className?: string;
  action?: ReactNode;
  children?: ReactNode;
}) {
  const { canNavigate } = usePersonaAccess();
  const breakdown = [
    { key: "compliant", label: labels.compliant, count: counts.compliant, start: 0 },
    { key: "nonCompliant", label: labels.nonCompliant, count: counts.nonCompliant, start: counts.compliant },
    { key: "unknown", label: labels.unknown ?? (counts.unknown ? defaultLabels.unknown : undefined),
      count: counts.unknown, start: counts.compliant + counts.nonCompliant }
  ] as const;

  return <section className={className ? `network-risk-coverage ${className}` : "network-risk-coverage"}
    aria-labelledby={titleId} aria-label={titleId ? undefined : label}>
    <header>
      <div>
        <h3 id={titleId}>{label}</h3>
        <p>{counts.total ? `${number(counts.total)} ${note}` : emptyLabel}</p>
      </div>
      {action}
    </header>
    <div className="network-risk-coverage-detail">
      <div className="network-risk-doughnut">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          {breakdown.filter(item => item.count > 0).map(item => {
            const target = assessmentHrefs?.[item.key];
            const path = <path className={item.key} d={doughnutSlice(item.start / counts.total, (item.start + item.count) / counts.total)} />;
            return target && canNavigate(target) ? <a key={item.key} href={target} tabIndex={-1}>{path}</a>
              : <g key={item.key}>{path}</g>;
          })}
        </svg>
        <span>{counts.percent === null ? "N/A" : `${counts.percent}%`}</span>
      </div>
      <ul aria-label={label + " assessment breakdown"}>
        {breakdown.filter(item => item.label).map(item => {
          const content = <><span><i className={item.key} aria-hidden="true" />{item.label}</span><strong>{number(item.count)}</strong></>;
          const target = assessmentHrefs?.[item.key];
          return <li key={item.key}>{item.count && target ? <Link href={target} prefetch={false}
            aria-label={`View ${label}: ${item.label}, ${number(item.count)} assessments`}>{content}</Link>
            : <span className="network-risk-coverage-count">{content}</span>}</li>;
        })}
        {counts.inapplicable !== undefined && <li>
          {counts.inapplicable > 0 && inapplicableHref && canNavigate(inapplicableHref)
            ? <Link href={inapplicableHref} prefetch={false} aria-label={`View ${number(counts.inapplicable)} CIs with no required discovery tools in End Point Explorer`}>
              <span>N/A</span><strong>{number(counts.inapplicable)}</strong>
            </Link>
            : <span className="network-risk-coverage-count"><span>N/A</span><strong>{number(counts.inapplicable)}</strong></span>}
        </li>}
      </ul>
    </div>
    {children}
  </section>;
}
