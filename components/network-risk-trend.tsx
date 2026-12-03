"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { PersonaPopupButton } from "@/components/persona-popup-button";
import { usePersonaAccess } from "@/components/persona-provider";
import { RiskDialog } from "@/components/risk-dialog";
import { severityBarColors } from "@/components/findings-duration-panel";
import type { RiskProfileModel } from "@/lib/risk-profile";

type TrendPoints = RiskProfileModel["trend"]["points"];

function TrendChart({ points, snapshotDate }: { points: TrendPoints; snapshotDate: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [cursor, setCursor] = useState<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !points.length) return;
    const draw = () => {
      const { width, height } = canvas.getBoundingClientRect();
      const paint = canvas.getContext("2d");
      if (!paint || width <= 0 || height <= 0) return;
      const ratio = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      paint.scale(ratio, ratio);
      const left = 38, right = width - 14, top = 10, bottom = height - 26;
      if (right <= left || bottom <= top) return;
      const maximum = Math.max(1, ...points.map(point => Math.max(point.critical, point.high)));
      const step = Math.max(1, Math.ceil(maximum / 4));
      const scale = Math.ceil(maximum / step) * step;
      const x = (index: number) => left + (right - left) * index / Math.max(1, points.length - 1);
      const y = (value: number) => bottom - (bottom - top) * value / scale;
      paint.font = "11px system-ui";
      paint.fillStyle = "#a8c4d6";
      paint.strokeStyle = "#355063";
      for (let value = 0; value <= scale; value += step) {
        paint.fillText(String(value), 3, y(value) + 4);
        paint.beginPath();
        paint.moveTo(left, y(value));
        paint.lineTo(right, y(value));
        paint.stroke();
      }
      const last = points.length - 1;
      for (const index of [...new Set([0, Math.round(last / 2), last])]) {
        paint.textAlign = index === 0 ? "left" : index === last ? "right" : "center";
        paint.fillText(points[index].date.slice(5), x(index), height - 6);
      }
      const series = [["high", "High Risk"], ["critical", "Critical Exposure"]] as const;
      for (const [key, name] of series) {
        paint.beginPath();
        paint.strokeStyle = severityBarColors[name];
        paint.fillStyle = severityBarColors[name];
        paint.lineWidth = 2;
        points.forEach((point, index) => {
          const value = point[key];
          if (value === 0) return;

          const previous = points[index - 1]?.[key] ?? 0;
          if (previous > 0) {
            paint.lineTo(x(index), y(previous));
            paint.lineTo(x(index), y(value));
          } else {
            paint.moveTo(x(index), y(value));
            if (!points[index + 1]?.[key]) {
              paint.fillRect(x(index) - 2, y(value) - 2, 4, 4);
            }
          }
        });
        paint.stroke();
      }
      if (cursor !== null) {
        paint.beginPath();
        paint.lineWidth = 1;
        paint.strokeStyle = "#d5eaf5";
        paint.moveTo(x(cursor), top);
        paint.lineTo(x(cursor), bottom);
        paint.stroke();
      }
    };
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    draw();
    return () => observer.disconnect();
  }, [points, cursor]);

  if (!points.length) return <p className="discovery-overview-note">No dated evidence for the selected snapshot.</p>;
  const selectedIndex = cursor ?? points.length - 1;
  const point = points[selectedIndex];
  return <div className="network-risk-trend-chart">
    <canvas className="network-risk-trend" ref={canvasRef} role="img"
      aria-label={"Daily open critical and high findings from " + points[0].date + " to " + points.at(-1)?.date}
      onPointerMove={event => {
        const bounds = event.currentTarget.getBoundingClientRect();
        const position = Math.max(0, Math.min(1, (event.clientX - bounds.left - 38) / Math.max(1, bounds.width - 52)));
        setCursor(Math.round(position * (points.length - 1)));
      }} />
    {cursor !== null && <p className="discovery-overview-note">
      {point.date} ? {point.date > snapshotDate ? "No snapshot evidence" : `${point.critical} critical ? ${point.high} high`}
    </p>}
  </div>;
}

export function NetworkRiskTrend({ model, active, selectedDataDate }: { model: RiskProfileModel; active: boolean; selectedDataDate: string }) {
  const [days, setDays] = useState(90);
  const [expanded, setExpanded] = useState(false);
  const { canOpenPopup } = usePersonaAccess();
  const titleId = useId();
  const dialogTitleId = useId();
  const points = useMemo(() => {
    const requestedEnd = Date.parse(selectedDataDate + "T00:00:00Z");
    const end = Number.isFinite(requestedEnd) ? requestedEnd : Date.parse(model.snapshotDate + "T00:00:00Z");
    if (!Number.isFinite(end)) return [];
    const series = new Map(model.trend.points.map(point => [point.date, point]));
    return Array.from({ length: days }, (_, index) => {
      const date = new Date(end - (days - index - 1) * 86400000).toISOString().slice(0, 10);
      // Keep the time axis complete without carrying finding counts past recorded evidence.
      return series.get(date) ?? { date, critical: 0, high: 0 };
    });
  }, [days, model.snapshotDate, model.trend.points, selectedDataDate]);
  const period = <select className="report-sort" aria-label="Risk trend period" value={days} onChange={event => setDays(Number(event.target.value))}>
    <option value={30}>Last 30 days</option><option value={90}>Last 90 days</option><option value={365}>Last 12 months</option>
  </select>;
  const legend = <ul className="measures-duration-legend" aria-label="Trend legend">
    <li><span style={{ background: severityBarColors["Critical Exposure"] }} />Critical Exposure</li>
    <li><span style={{ background: severityBarColors["High Risk"] }} />High Risk</li>
  </ul>;
  return <section className="discovery-overview-panel" aria-labelledby={titleId}>
    <header><h2 id={titleId}>Critical &amp; high findings over time</h2>
      <div className="network-risk-trend-actions">{period}
        <PersonaPopupButton popup="risk-trend" type="button" className="endpoint-export" aria-haspopup="dialog"
          aria-expanded={expanded && active} onClick={() => setExpanded(true)}>Expand chart ↗</PersonaPopupButton>
      </div>
    </header>
    <p className="discovery-overview-note">Through {points.at(-1)?.date}. Findings evidence through {model.snapshotDate}.</p>
    {legend}
    {active && <TrendChart points={points} snapshotDate={model.snapshotDate} key={selectedDataDate + days} />}
    {model.trend.undated > 0 && <p className="discovery-overview-note">{model.trend.undated} findings with missing or invalid dates are excluded.</p>}
    {expanded && active && canOpenPopup("risk-trend") && <RiskDialog className="risk-trend-dialog panel" labelledBy={dialogTitleId} onClose={() => setExpanded(false)}>
      <header><h2 id={dialogTitleId}>Critical &amp; high findings over time</h2>
        <button type="button" autoFocus className="endpoint-export" onClick={() => setExpanded(false)}>Close</button>
      </header>
      <p className="discovery-overview-note">Snapshot {model.snapshotDate}</p>
      <div className="network-risk-trend-actions">{period}{legend}</div>
      <TrendChart points={points} snapshotDate={model.snapshotDate} key={selectedDataDate + days} />
    </RiskDialog>}
  </section>;
}
