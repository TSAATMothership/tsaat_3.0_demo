"use client";

import { useEffect, useRef } from "react";

interface CoverageByToolPoint {
  label: string;
  coveragePercent: number;
}

const targetColor = "#46c0de";
const coverageColor = "#ff8b77";

function drawCoverage(canvas: HTMLCanvasElement, data: CoverageByToolPoint[]) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext("2d");
  if (!context || !width || !height) return;

  context.scale(scale, scale);
  const x = width / 2;
  const y = height / 2;
  const radius = Math.min(width * 0.29, height * 0.37);
  const angles = data.map((_, index) => -Math.PI / 2 + 2 * Math.PI * index / data.length);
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
  polygon(data.map(tool => tool.coveragePercent), "#ff8b7744", coverageColor);
  context.font = "11px system-ui, sans-serif";
  context.textBaseline = "middle";
  data.forEach((tool, index) => {
    const angle = angles[index];
    const marker = point(angle, radius * tool.coveragePercent / 100);
    context.beginPath();
    context.arc(marker.x, marker.y, 3.5, 0, 2 * Math.PI);
    context.fillStyle = coverageColor;
    context.fill();
    const label = point(angle, radius + 16);
    const centre = Math.abs(Math.cos(angle)) < 0.2;
    context.textAlign = centre ? "center" : Math.cos(angle) < 0 ? "right" : "left";
    context.fillStyle = "#c8ddec";
    context.fillText(tool.label, label.x, label.y - 5, centre ? width - 10 : Math.max(24, Math.min(label.x, width - label.x) - 1));
    context.fillStyle = coverageColor;
    context.fillText(`${tool.coveragePercent}%`, label.x, label.y + 8);
  });
}

export function CoverageByToolRadar({ data }: { data: CoverageByToolPoint[] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const draw = () => drawCoverage(element, data);
    const observer = new ResizeObserver(draw);
    observer.observe(element);
    draw();
    return () => observer.disconnect();
  }, [data]);
  if (!data.length) return <p>No matching tool coverage.</p>;
  return <figure>
    <figcaption className="text-xs font-semibold text-slate-300">Coverage by tool</figcaption>
    <canvas ref={canvas} className="coverage-radar-plot block w-full" role="img"
      aria-label={`Target 100% coverage. ${data.map(tool => `${tool.label}: ${tool.coveragePercent}%`).join(", ")}`} />
    <ul className="flex flex-wrap justify-center gap-4 text-xs">
      <li className="text-sky-300">Target 100%</li>
      <li className="text-[#ff8b77]">Observed tool coverage</li>
    </ul>
  </figure>;
}
