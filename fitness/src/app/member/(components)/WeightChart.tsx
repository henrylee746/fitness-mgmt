"use client";

import React, { useState } from "react";
import { HealthMetric } from "@/lib/types";
import { Panel, PanelBody, PanelHeader } from "@/components/dashboard/DashboardPrimitives";
import { formatShortDate, formatWeight } from "@/components/dashboard/format";
import { useHydrated } from "@/components/dashboard/use-hydrated";

interface Point {
  x: number;
  y: number;
}

function buildMonotonePath(points: Point[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  if (points.length === 2) {
    return `M ${points[0].x} ${points[0].y} L ${points[1].x} ${points[1].y}`;
  }

  const n = points.length;
  const dx: number[] = [];
  const dy: number[] = [];
  const slopes: number[] = [];

  for (let i = 0; i < n - 1; i++) {
    const deltaX = points[i + 1].x - points[i].x || 1;
    const deltaY = points[i + 1].y - points[i].y;
    dx.push(deltaX);
    dy.push(deltaY);
    slopes.push(deltaY / deltaX);
  }

  const tangents: number[] = new Array(n).fill(0);
  tangents[0] = slopes[0];
  tangents[n - 1] = slopes[n - 2];

  for (let i = 1; i < n - 1; i++) {
    if (slopes[i - 1] * slopes[i] <= 0) {
      tangents[i] = 0;
    } else {
      const common = dx[i - 1] + dx[i];
      tangents[i] =
        (3 * common) /
        ((common + dx[i]) / slopes[i - 1] + (common + dx[i - 1]) / slopes[i]);
    }
  }

  let path = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    const cp1x = points[i].x + h;
    const cp1y = points[i].y + tangents[i] * h;
    const cp2x = points[i + 1].x - h;
    const cp2y = points[i + 1].y - tangents[i + 1] * h;
    path += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${points[i + 1].x.toFixed(1)} ${points[i + 1].y.toFixed(1)}`;
  }
  return path;
}

export function WeightChart({ metrics }: { metrics: HealthMetric[] }) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  // The server does not know the viewer's time zone, so dates fill in after hydration
  const hydrated = useHydrated();
  const shortDate = (value: Date | undefined) =>
    hydrated ? formatShortDate(value) : "…";

  const latest = metrics.length > 0 ? metrics[metrics.length - 1] : null;
  const activeIndex =
    hoveredIndex !== null && hoveredIndex < metrics.length
      ? hoveredIndex
      : metrics.length - 1;
  const activeMetric = activeIndex >= 0 ? metrics[activeIndex] : null;
  const target = latest?.weightGoal ?? null;

  const width = 680;
  const height = 240;
  const left = 48;
  const right = 20;
  const top = 20;
  const bottom = 32;
  const plotW = width - left - right;
  const plotH = height - top - bottom;
  const bottomY = top + plotH;

  const allValues = metrics.map((m) => m.weight);
  if (target !== null) allValues.push(target);

  const rawMin = allValues.length > 0 ? Math.min(...allValues) : 140;
  const rawMax = allValues.length > 0 ? Math.max(...allValues) : 190;
  const rawSpan = Math.max(10, rawMax - rawMin);
  const minY = Math.floor((rawMin - rawSpan * 0.2) / 2) * 2;
  const maxY = Math.ceil((rawMax + rawSpan * 0.2) / 2) * 2;
  const ySpan = Math.max(10, maxY - minY);

  const toY = (val: number) => bottomY - ((val - minY) / ySpan) * plotH;
  const toX = (idx: number) =>
    metrics.length <= 1
      ? left + plotW / 2
      : left + (idx / (metrics.length - 1)) * plotW;

  const yTicks = [0, 1, 2, 3].map((step) =>
    Math.round(minY + (ySpan * step) / 3),
  );

  const points: Point[] = metrics.map((m, idx) => ({
    x: toX(idx),
    y: toY(m.weight),
  }));

  const linePath = buildMonotonePath(points);
  const areaPath =
    points.length >= 2
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${bottomY} L ${points[0].x.toFixed(1)} ${bottomY} Z`
      : "";

  const xLabelIndices: number[] = [];
  if (metrics.length <= 6) {
    for (let i = 0; i < metrics.length; i++) {
      xLabelIndices.push(i);
    }
  } else {
    const desired = 5;
    for (let i = 0; i < desired; i++) {
      const idx = Math.round((i / (desired - 1)) * (metrics.length - 1));
      if (!xLabelIndices.includes(idx)) xLabelIndices.push(idx);
    }
  }

  const targetY = target !== null ? toY(target) : null;
  const targetLabelAbove = targetY !== null ? targetY > top + 20 : true;

  const deltaFromTarget =
    activeMetric !== null ? activeMetric.weight - activeMetric.weightGoal : null;

  const subtitle =
    metrics.length === 0
      ? "No entries logged yet"
      : `${metrics.length} logged ${metrics.length === 1 ? "entry" : "entries"} · Updated ${shortDate(latest?.timestamp)}`;

  return (
    <Panel id="weight-trend">
      <PanelHeader
        title="Weight trajectory"
        description={subtitle}
        action={
          <div className="flex items-center gap-4 text-[12px] text-[var(--dash-text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-0.5 w-3.5 bg-[var(--dash-accent)] inline-block"
              />
              Logged
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-0 w-3.5 border-t border-dashed border-[var(--dash-accent)] inline-block"
              />
              Target
            </span>
          </div>
        }
      />
      <PanelBody className="space-y-4">
        {activeMetric ? (
          <div className="flex flex-wrap items-baseline justify-between gap-3 pb-2 border-b border-[var(--dash-hairline)]">
            <div className="flex items-baseline gap-3">
              <span className="text-[24px] leading-none font-medium tabular-nums text-[var(--dash-text-primary)]">
                {formatWeight(activeMetric.weight)}
              </span>
              <span className="font-mono text-[12px] tabular-nums text-[var(--dash-text-muted)]">
                {shortDate(activeMetric.timestamp)}
              </span>
            </div>
            {deltaFromTarget !== null ? (
              <span className="font-mono text-[12px] tabular-nums text-[var(--dash-text-secondary)]">
                {deltaFromTarget === 0
                  ? `On ${activeMetric.weightGoal} lb target`
                  : `${Math.abs(deltaFromTarget)} lbs ${deltaFromTarget > 0 ? "above" : "below"} ${activeMetric.weightGoal} lb target`}
              </span>
            ) : null}
          </div>
        ) : null}

        <div className="relative h-[260px] w-full">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-full w-full overflow-visible"
            role="img"
            aria-label="Weight progress over time against target weight"
            onMouseLeave={() => setHoveredIndex(null)}
          >
            <defs>
              <linearGradient id="weightAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="0%"
                  stopColor="var(--dash-accent)"
                  stopOpacity="0.16"
                />
                <stop
                  offset="100%"
                  stopColor="var(--dash-accent)"
                  stopOpacity="0"
                />
              </linearGradient>
            </defs>

            {yTicks.map((tick) => {
              const y = toY(tick);
              return (
                <g key={tick}>
                  <line
                    x1={left}
                    y1={y}
                    x2={width - right}
                    y2={y}
                    stroke="var(--dash-hairline)"
                    strokeWidth="1"
                  />
                  <text
                    x={left - 10}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-[var(--dash-text-muted)] font-mono text-[11px]"
                    style={{ fontVariantNumeric: "tabular-nums" }}
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {targetY !== null && target !== null ? (
              <g>
                <line
                  x1={left}
                  y1={targetY}
                  x2={width - right}
                  y2={targetY}
                  stroke="var(--dash-accent)"
                  strokeOpacity="0.6"
                  strokeDasharray="4 4"
                  strokeWidth="1.25"
                />
                <text
                  x={width - right}
                  y={targetLabelAbove ? targetY - 6 : targetY + 14}
                  textAnchor="end"
                  className="fill-[var(--dash-accent-ink)] font-mono text-[11px]"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  Target {target} lbs
                </text>
              </g>
            ) : null}

            {areaPath ? (
              <path d={areaPath} fill="url(#weightAreaGrad)" />
            ) : null}

            {points.length >= 2 ? (
              <path
                d={linePath}
                fill="none"
                stroke="var(--dash-accent)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null}

            {points.map((pt, idx) => {
              const isSelected = idx === activeIndex;
              const entry = metrics[idx];
              return (
                <g
                  key={entry.id}
                  className="cursor-pointer focus:outline-none"
                  tabIndex={0}
                  role="button"
                  aria-label={`${shortDate(entry.timestamp)}: ${entry.weight} lbs, target ${entry.weightGoal} lbs`}
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onFocus={() => setHoveredIndex(idx)}
                >
                  <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isSelected ? 4.5 : 3}
                    fill={
                      isSelected ? "var(--dash-accent)" : "var(--dash-card)"
                    }
                    stroke="var(--dash-accent)"
                    strokeWidth="2"
                  />
                </g>
              );
            })}

            {xLabelIndices.map((idx, pos) => {
              const pt = points[idx];
              if (!pt) return null;
              const anchor =
                xLabelIndices.length === 1
                  ? "middle"
                  : pos === 0
                    ? "start"
                    : pos === xLabelIndices.length - 1
                      ? "end"
                      : "middle";
              return (
                <text
                  key={metrics[idx].id}
                  x={pt.x}
                  y={height - 8}
                  textAnchor={anchor}
                  className="fill-[var(--dash-text-muted)] font-mono text-[11px]"
                >
                  {shortDate(metrics[idx].timestamp)}
                </text>
              );
            })}
          </svg>

          {metrics.length === 0 ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center pointer-events-none">
              <p className="text-[14px] text-[var(--dash-text-secondary)]">
                No weigh-ins logged
              </p>
              <a
                href="#profile-metrics"
                className="pointer-events-auto text-[13px] font-medium text-[var(--dash-accent-ink)] hover:underline"
              >
                Log your first entry below
              </a>
            </div>
          ) : null}
        </div>

        {metrics.length === 1 ? (
          <p className="text-[12px] text-[var(--dash-text-muted)]">
            Log a second weigh-in below to see your trend line
          </p>
        ) : null}
      </PanelBody>
    </Panel>
  );
}
