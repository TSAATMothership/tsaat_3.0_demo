"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import Link from "@/components/persona-link";
import { discoveryToolGapsHref } from "@/lib/discovery-explorer-links";
import type { WorkspaceSearchParams } from "@/lib/workspace-navigation";

export interface CoverageByToolPoint {
  id: string;
  label: string;
  coveragePercent: number;
}

const targetColor = "#46c0de";
const coverageColor = "#ff8b77";
const animationDuration = 720;
const visibleFraction = 0.15;
const radiusWidth = 0.19;
const minimumPerimeterWidth = 265;
const radiusHeight = 0.32;
const axisAngle = (index: number, count: number) => -Math.PI / 2 + 2 * Math.PI * index / count;

function drawCoverage(canvas: HTMLCanvasElement, data: CoverageByToolPoint[], progress: number, denseLabels: boolean) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;

  const scale = window.devicePixelRatio || 1;
  const pixelWidth = Math.round(width * scale);
  const pixelHeight = Math.round(height * scale);
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
  const context = canvas.getContext("2d");
  if (!context) return;

  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.clearRect(0, 0, width, height);
  const x = width / 2;
  const y = height / 2;
  const radius = Math.min(width * radiusWidth, height * radiusHeight);
  const angles = data.map((_, index) => axisAngle(index, data.length));
  const point = (angle: number, distance: number) => ({ x: x + Math.cos(angle) * distance, y: y + Math.sin(angle) * distance });
  const polygon = (values: number[], fill: string | undefined, stroke: string) => {
    context.beginPath();
    angles.forEach((angle, index) => {
      const next = point(angle, radius * values[index] / 100);
      if (index === 0) context.moveTo(next.x, next.y);
      else context.lineTo(next.x, next.y);
    });
    if (angles.length > 2) context.closePath();
    if (fill && angles.length > 2) {
      context.fillStyle = fill;
      context.fill();
    }
    context.strokeStyle = stroke;
    context.stroke();
  };
  for (let percent = 20; percent <= 100; percent += 20) {
    if (angles.length > 2) {
      polygon(data.map(() => percent), percent === 100 ? "#46c0de19" : undefined, percent === 100 ? targetColor : "#294454");
    } else {
      context.beginPath();
      context.arc(x, y, radius * percent / 100, 0, 2 * Math.PI);
      context.strokeStyle = percent === 100 ? targetColor : "#294454";
      context.stroke();
    }
  }
  for (const angle of angles) {
    const edge = point(angle, radius);
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(edge.x, edge.y);
    context.strokeStyle = "#355468";
    context.stroke();
  }
  const observed = data.map(tool => tool.coveragePercent * progress);
  polygon(observed, "#ff8b7744", coverageColor);
  context.font = "600 11px system-ui, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  angles.forEach((angle, index) => {
    const marker = point(angle, radius * observed[index] / 100);
    context.beginPath();
    context.arc(marker.x, marker.y, 3.5, 0, 2 * Math.PI);
    context.fillStyle = coverageColor;
    context.fill();

    if (denseLabels || width <= minimumPerimeterWidth) {
      const label = point(angle, radius + 14);
      context.fillStyle = "#a8c4d6";
      context.fillText(String(index + 1), label.x, label.y);
    }
  });
}

export function CoverageByToolRadar({ data, scope }: {
  data: CoverageByToolPoint[];
  scope: WorkspaceSearchParams & { dataDate: string };
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const denseLabels = data.length > 8 || data.some(tool => tool.label.length > 20);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let progress = motion.matches ? 1 : 0;
    let frame = 0;
    let startedAt: number | undefined;
    const draw = () => drawCoverage(element, data, progress, denseLabels);
    function animate(now: number) {
      startedAt ??= now;
      const elapsed = Math.min(1, (now - startedAt) / animationDuration);
      progress = 1 - (1 - elapsed) ** 3;
      draw();
      if (elapsed < 1) frame = window.requestAnimationFrame(animate);
    }

    const visibility = new IntersectionObserver(([entry]) => {
      if (progress === 1 || entry.intersectionRatio < visibleFraction) return;
      visibility.disconnect();
      frame = window.requestAnimationFrame(animate);
    }, { threshold: visibleFraction });
    function respectReducedMotion() {
      if (!motion.matches) return;
      window.cancelAnimationFrame(frame);
      visibility.disconnect();
      progress = 1;
      draw();
    }
    const resize = new ResizeObserver(draw);
    resize.observe(element);
    if (!motion.matches) visibility.observe(element);
    motion.addEventListener("change", respectReducedMotion);
    draw();
    return () => {
      window.cancelAnimationFrame(frame);
      visibility.disconnect();
      resize.disconnect();
      motion.removeEventListener("change", respectReducedMotion);
    };
  }, [data, denseLabels]);
  if (!data.length) return <p>No matching tool coverage.</p>;
  return <figure className="coverage-radar">
    <figcaption className="text-xs font-semibold text-slate-300">Select each tool to drill through to the coverage gaps.</figcaption>
    <div className="coverage-radar-area">
      <div className="coverage-radar-stage" style={{ "--radar-width-fraction": radiusWidth * 100 + "cqw",
        "--radar-height-fraction": radiusHeight } as CSSProperties}>
        <canvas ref={canvas} className="coverage-radar-plot block w-full" role="img"
          aria-label={`Target 100% coverage. ${data.map(tool => `${tool.label}: ${tool.coveragePercent}%`).join(", ")}`} />
        <ol className="coverage-radar-labels" aria-label="Coverage gaps by tool" data-dense={denseLabels || undefined}>
          {data.map((tool, index) => {
            const angle = axisAngle(index, data.length);
            const x = Number(Math.cos(angle).toFixed(5));
            const y = Number(Math.sin(angle).toFixed(5));
            const side = x < -0.2 ? "left" : x > 0.2 ? "right" : "centre";
            return <li key={tool.id} data-side={side}
              style={{ "--radar-x": x, "--radar-y": y, "--radar-abs-x": Math.abs(x) } as CSSProperties}>
              <Link href={discoveryToolGapsHref(scope, tool.label)} prefetch={false} className="coverage-radar-tool"
                aria-label={`${tool.label}, ${tool.coveragePercent}% coverage. View coverage gaps`}>
                <span className="coverage-radar-axis" aria-hidden="true">{index + 1}</span>
                <span className="coverage-radar-tool-name">{tool.label}</span>
                <strong className={tool.coveragePercent === 100 ? "is-full" : undefined}>{tool.coveragePercent}%</strong>
              </Link>
            </li>;
          })}
        </ol>
      </div>
      <ul className="flex flex-wrap justify-center gap-4 text-xs">
        <li className="text-sky-300">Target 100%</li>
        <li className="text-[#ff8b77]">Observed tool coverage</li>
      </ul>
    </div>
  </figure>;
}
