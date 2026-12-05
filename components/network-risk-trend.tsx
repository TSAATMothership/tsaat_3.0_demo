"use client";

import { useEffect, useId, useMemo, useRef, useState, type PointerEvent, type MutableRefObject } from "react";
import { PersonaPopupButton } from "@/components/persona-popup-button";
import { usePersonaAccess } from "@/components/persona-provider";
import { RiskDialog } from "@/components/risk-dialog";
import { severityBarColors } from "@/components/findings-duration-panel";
import type { RiskProfileModel } from "@/lib/risk-profile";

type TrendPoints = RiskProfileModel["trend"]["points"];

const fullDate = new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const shortDate = new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short", timeZone: "UTC" });
const plotInsets = { left: 38, right: 14, top: 10, bottom: 26 };

function TrendChart({ points, snapshotDate, expanded = false, entrance }: {
  points: TrendPoints; snapshotDate: string; expanded?: boolean; entrance?: MutableRefObject<boolean>;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [inspection, setInspection] = useState<{ index: number; guideVisible: boolean }>();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !points.length) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let progress = entrance && !entrance.current && !motion.matches ? 0 : 1;
    let frame = 0;
    let startedAt: number | undefined;
    let pulseProgress: number | undefined;
    let visible = false;
    const maximum = Math.max(1, ...points.map(point => Math.max(point.critical, point.high)));
    const draw = () => {
      const { width, height } = canvas.getBoundingClientRect();
      const paint = canvas.getContext("2d");
      if (!paint || width <= 0 || height <= 0) return;
      const ratio = window.devicePixelRatio || 1;
      const pixelWidth = Math.round(width * ratio), pixelHeight = Math.round(height * ratio);
      if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
      if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
      paint.setTransform(ratio, 0, 0, ratio, 0, 0);
      paint.clearRect(0, 0, width, height);
      paint.lineWidth = 1;
      const { left, top } = plotInsets;
      const right = width - plotInsets.right, bottom = height - plotInsets.bottom;
      if (right <= left || bottom <= top) return;
      const step = Math.max(1, Math.ceil(maximum / 4));
      const scale = Math.ceil(maximum / step) * step;
      const x = (index: number) => left + (right - left) * index / Math.max(1, points.length - 1);
      const y = (value: number) => bottom - (bottom - top) * value / scale;
      paint.font = expanded ? "12px system-ui" : "11px system-ui";
      paint.fillStyle = "#a8c4d6";
      paint.strokeStyle = expanded ? "#254251" : "#355063";
      paint.textAlign = expanded ? "right" : "left";
      for (let value = 0; value <= scale; value += step) {
        paint.fillText(String(value), expanded ? left - 8 : 3, y(value) + 4);
        paint.beginPath();
        paint.moveTo(left, y(value));
        paint.lineTo(right, y(value));
        paint.stroke();
      }
      const last = points.length - 1;
      const intervals = expanded && width >= 600 ? 4 : 2;
      const ticks = new Set(Array.from({ length: intervals + 1 }, (_, index) => Math.round(index * last / intervals)));
      for (const index of ticks) {
        paint.textAlign = index === 0 ? "left" : index === last ? "right" : "center";
        const date = points[index].date;
        paint.fillText(expanded ? shortDate.format(new Date(date)) : date.slice(5), x(index), height - 6);
      }
      paint.save();
      if (progress < 1) {
        paint.beginPath();
        paint.rect(left - 2, 0, progress * (right - left + 4), height);
        paint.clip();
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
        if (pulseProgress !== undefined) {
          const haloWidth = Math.min(48, (right - left) * 0.12);
          const center = left - haloWidth + pulseProgress * (right - left + 2 * haloWidth);
          const glow = paint.createLinearGradient(center - haloWidth, 0, center + haloWidth, 0);
          glow.addColorStop(0, "transparent");
          glow.addColorStop(0.5, severityBarColors[name]);
          glow.addColorStop(1, "transparent");
          paint.strokeStyle = glow;
          paint.lineWidth = 8;
          paint.globalAlpha = 0.35;
          paint.stroke();
          const highlight = paint.createLinearGradient(center - haloWidth, 0, center + haloWidth, 0);
          highlight.addColorStop(0, "transparent");
          highlight.addColorStop(0.5, "#fff");
          highlight.addColorStop(1, "transparent");
          paint.strokeStyle = highlight;
          paint.lineWidth = 2;
          paint.globalAlpha = 0.85;
          paint.stroke();
          paint.globalAlpha = 1;
        }
      }
      paint.restore();
    };
    function animate(now: number) {
      startedAt ??= now;
      const elapsed = Math.min(1, (now - startedAt) / 880);
      progress = 1 - (1 - elapsed) ** 2;
      pulseProgress = elapsed === 1 ? ((now - startedAt - 880) % 3800) / 3800 : undefined;
      draw();
      frame = window.requestAnimationFrame(animate);
    }
    function updateAnimation() {
      window.cancelAnimationFrame(frame);
      pulseProgress = undefined;
      if (motion.matches) {
        progress = 1;
        if (entrance) entrance.current = true;
      } else if (visible) {
        startedAt ??= performance.now() - (progress === 1 ? 880 : 0);
        if (entrance) entrance.current = true;
        frame = window.requestAnimationFrame(animate);
      }
      draw();
    }
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.15;
      updateAnimation();
    }, { threshold: 0.15 });
    const resize = new ResizeObserver(draw);
    resize.observe(canvas);
    visibility.observe(canvas);
    motion.addEventListener("change", updateAnimation);
    draw();
    return () => {
      window.cancelAnimationFrame(frame);
      visibility.disconnect();
      resize.disconnect();
      motion.removeEventListener("change", updateAnimation);
    };
  }, [points, expanded, entrance]);

  if (!points.length) return <p className="discovery-overview-note risk-trend-empty">No dated evidence for the selected snapshot.</p>;
  const lastIndex = points.length - 1;
  const inspectedIndex = !expanded || inspection?.guideVisible ? inspection?.index : undefined;
  const point = points[inspectedIndex ?? lastIndex];
  const hasEvidence = point.date <= snapshotDate;
  const fraction = (inspection?.index ?? 0) / Math.max(1, lastIndex);
  const horizontalInsets = plotInsets.left + plotInsets.right;
  function inspectPoint(event: PointerEvent<HTMLCanvasElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const position = Math.max(0, Math.min(1, (event.clientX - bounds.left - plotInsets.left) / Math.max(1, bounds.width - horizontalInsets)));
    const index = Math.round(position * lastIndex);
    setInspection(current => current?.index === index && current.guideVisible ? current : { index, guideVisible: true });
  }
  return <div className="network-risk-trend-chart">
    <div className="risk-trend-plot">
      <canvas className="network-risk-trend" ref={canvasRef} role="img"
        aria-label={"Daily open critical and high findings from " + points[0].date + " to " + points.at(-1)?.date}
        onPointerEnter={event => { if (event.pointerType !== "touch") inspectPoint(event); }}
        onPointerMove={inspectPoint} onPointerDown={expanded ? inspectPoint : undefined}
        onPointerLeave={event => {
          if (event.pointerType !== "touch") setInspection(current => current && { ...current, guideVisible: false });
        }} />
      <span className="risk-trend-guide" aria-hidden="true" data-visible={inspection?.guideVisible || undefined}
        style={{ left: `calc(${fraction * 100}% + ${plotInsets.left}px - ${fraction * horizontalInsets}px)`,
          top: plotInsets.top, bottom: plotInsets.bottom }} />
    </div>
    {expanded ? <div className="risk-trend-readout">
      <time dateTime={point.date}>{fullDate.format(new Date(point.date))}</time>
      {hasEvidence ? <div className="risk-trend-counts">
        <span><strong>{point.critical}</strong> critical</span>
        <span><strong>{point.high}</strong> high</span>
      </div> : <span>No snapshot evidence</span>}
    </div> : <p className="discovery-overview-note" style={{ visibility: inspection ? "visible" : "hidden" }}>
      {point.date} · {hasEvidence ? `${point.critical} critical · ${point.high} high` : "No snapshot evidence"}
    </p>}
  </div>;
}

export function NetworkRiskTrend({ model, active, selectedDataDate }: { model: RiskProfileModel; active: boolean; selectedDataDate: string }) {
  const [days, setDays] = useState(90);
  const [expanded, setExpanded] = useState(false);
  const entrance = useRef(false);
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
  const startDate = points[0]?.date;
  const endDate = points.at(-1)?.date;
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
    <p className="discovery-overview-note">Through {endDate}. Findings evidence through {model.snapshotDate}.</p>
    {legend}
    {active && <TrendChart points={points} snapshotDate={model.snapshotDate} entrance={entrance} key={selectedDataDate + days} />}
    {model.trend.undated > 0 && <p className="discovery-overview-note">{model.trend.undated} findings with missing or invalid dates are excluded.</p>}
    {expanded && active && canOpenPopup("risk-trend") && <RiskDialog className="risk-trend-dialog panel" labelledBy={dialogTitleId} onClose={() => setExpanded(false)}>
      <header className="risk-trend-dialog-header">
        <div>
          <h2 id={dialogTitleId}>Critical &amp; high findings over time</h2>
          {startDate && endDate && <p className="risk-trend-range">
            <time dateTime={startDate}>
              {(startDate.slice(0, 4) === endDate.slice(0, 4) ? shortDate : fullDate).format(new Date(startDate))}
            </time>
            {" – "}
            <time dateTime={endDate}>{fullDate.format(new Date(endDate))}</time>
          </p>}
        </div>
        <button type="button" autoFocus className="risk-trend-close" aria-label="Close chart" onClick={() => setExpanded(false)}>
          <span aria-hidden="true">&#215;</span>
        </button>
      </header>
      <div className="risk-trend-surface">
        <div className="risk-trend-toolbar">{legend}{period}</div>
        <TrendChart points={points} snapshotDate={model.snapshotDate} expanded key={selectedDataDate + days} />
      </div>
      {endDate && endDate > model.snapshotDate && <p className="risk-trend-evidence">
        Findings evidence through <time dateTime={model.snapshotDate}>{fullDate.format(new Date(model.snapshotDate))}</time>.
      </p>}
    </RiskDialog>}
  </section>;
}
