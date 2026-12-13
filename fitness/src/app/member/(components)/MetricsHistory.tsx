"use client";

import { IconChartLine } from "@tabler/icons-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { HealthMetric } from "@/lib/types";

const CHART_WIDTH = 560;
const CHART_HEIGHT = 220;
const PAD = { top: 18, right: 20, bottom: 32, left: 60 };
const PLOT_WIDTH = CHART_WIDTH - PAD.left - PAD.right;
const PLOT_HEIGHT = CHART_HEIGHT - PAD.top - PAD.bottom;

function formatAxisWeight(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function formatDate(timestamp: Date | string): string {
  return new Date(timestamp).toLocaleDateString("en-CA");
}

export const MetricsHistory = ({ metrics }: { metrics: HealthMetric[] }) => {
  const sortedDesc = [...metrics].sort((a, b) => {
    const timeDiff =
      new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
    return timeDiff !== 0 ? timeDiff : b.id - a.id;
  });

  const hasEnoughEntries = sortedDesc.length >= 2;
  const chronological = hasEnoughEntries ? [...sortedDesc].reverse() : [];

  const allValues = chronological.flatMap((entry) => [
    entry.weight,
    entry.weightGoal,
  ]);
  const rawMin = allValues.length > 0 ? Math.min(...allValues) : 0;
  const rawMax = allValues.length > 0 ? Math.max(...allValues) : 0;
  const rawSpan = rawMax - rawMin;
  const padAmount = rawSpan === 0 ? 1 : Math.max(1, Math.ceil(rawSpan * 0.1));
  const yMin = rawMin - padAmount;
  const yMax = rawMax + padAmount;
  const range = yMax - yMin || 1;
  const yMid = (yMin + yMax) / 2;

  const xFor = (index: number) =>
    PAD.left + (index / (chronological.length - 1 || 1)) * PLOT_WIDTH;
  const yFor = (value: number) =>
    PAD.top + PLOT_HEIGHT - ((value - yMin) / range) * PLOT_HEIGHT;

  const weightPoints = chronological
    .map(
      (entry, idx) =>
        `${xFor(idx).toFixed(2)},${yFor(entry.weight).toFixed(2)}`,
    )
    .join(" ");
  const goalPoints = chronological
    .map(
      (entry, idx) =>
        `${xFor(idx).toFixed(2)},${yFor(entry.weightGoal).toFixed(2)}`,
    )
    .join(" ");

  const yTicks = [yMax, yMid, yMin];
  const xTickIndices =
    chronological.length >= 3
      ? [0, Math.floor((chronological.length - 1) / 2), chronological.length - 1]
      : [0, chronological.length - 1];

  return (
    <Card className="w-full xl:max-w-2xl lg:max-w-lg md:max-w-md sm:max-w-sm max-w-xs">
      <CardHeader>
        <CardTitle className="flex gap-2 items-center">
          <span
            style={{ fontFamily: "var(--font-display)" }}
            className="font-black uppercase tracking-wide text-2xl leading-none"
          >
            Weight History
          </span>
          <IconChartLine className="text-primary" aria-hidden="true" />
        </CardTitle>
        <CardDescription className="text-xs tracking-wider uppercase">
          Track your weight and target progress over time
        </CardDescription>
      </CardHeader>

      <CardContent>
        {!hasEnoughEntries ? (
          <p className="text-sm text-muted-foreground py-6 text-center">
            Submit more check-ins to see your history
          </p>
        ) : (
          <div className="flex flex-col gap-5">
            <div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground mb-3">
                <div className="flex items-center gap-2">
                  <span className="inline-block w-5 border-t-2 border-primary" />
                  <span className="font-medium text-foreground">
                    Weight (lbs)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-block w-5 border-t-2 border-dashed border-muted-foreground" />
                  <span>Goal Weight (lbs)</span>
                </div>
              </div>

              <svg
                viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
                className="w-full h-auto"
                role="img"
                aria-label="Weight history chart"
              >
                {yTicks.map((tick, idx) => {
                  const y = yFor(tick);
                  return (
                    <g key={`y-tick-${idx}`}>
                      <line
                        x1={PAD.left}
                        x2={PAD.left + PLOT_WIDTH}
                        y1={y}
                        y2={y}
                        stroke="currentColor"
                        strokeOpacity={0.18}
                        strokeDasharray="3 3"
                      />
                      <text
                        x={PAD.left - 8}
                        y={y}
                        textAnchor="end"
                        dominantBaseline="middle"
                        className="fill-muted-foreground font-mono text-[10px]"
                      >
                        {formatAxisWeight(tick)} lbs
                      </text>
                    </g>
                  );
                })}

                <line
                  x1={PAD.left}
                  x2={PAD.left + PLOT_WIDTH}
                  y1={PAD.top + PLOT_HEIGHT}
                  y2={PAD.top + PLOT_HEIGHT}
                  stroke="currentColor"
                  strokeOpacity={0.3}
                />

                {xTickIndices.map((idx, tickPos) => {
                  const entry = chronological[idx];
                  const textAnchor =
                    tickPos === 0
                      ? "start"
                      : tickPos === xTickIndices.length - 1
                        ? "end"
                        : "middle";
                  return (
                    <text
                      key={`x-tick-${entry.id}-${tickPos}`}
                      x={xFor(idx)}
                      y={CHART_HEIGHT - 8}
                      textAnchor={textAnchor}
                      className="fill-muted-foreground font-mono text-[10px]"
                    >
                      {formatDate(entry.timestamp)}
                    </text>
                  );
                })}

                <polyline
                  data-series="weight-goal"
                  fill="none"
                  stroke="var(--muted-foreground)"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={goalPoints}
                />

                <polyline
                  data-series="weight"
                  fill="none"
                  stroke="var(--primary)"
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={weightPoints}
                />

                {chronological.map((entry, idx) => {
                  const cx = xFor(idx);
                  const dateLabel = formatDate(entry.timestamp);
                  return (
                    <g key={entry.id}>
                      <circle
                        data-series="goal-point"
                        cx={cx}
                        cy={yFor(entry.weightGoal)}
                        r={3.5}
                        fill="var(--card)"
                        stroke="var(--muted-foreground)"
                        strokeWidth={2}
                      >
                        <title>{`${dateLabel} Goal: ${entry.weightGoal} lbs`}</title>
                      </circle>
                      <circle
                        data-series="weight-point"
                        cx={cx}
                        cy={yFor(entry.weight)}
                        r={4}
                        fill="var(--primary)"
                      >
                        <title>{`${dateLabel}: ${entry.weight} lbs`}</title>
                      </circle>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="max-h-72 overflow-y-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Weight</TableHead>
                    <TableHead>Goal Weight</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedDesc.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell className="font-mono text-xs">
                        {formatDate(entry.timestamp)}
                      </TableCell>
                      <TableCell className="font-semibold">
                        {entry.weight} lbs
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {entry.weightGoal} lbs
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
