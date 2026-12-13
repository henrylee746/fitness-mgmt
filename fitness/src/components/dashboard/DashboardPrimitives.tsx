import React from "react";
import { cn } from "@/lib/utils";
import { formatSeatCount } from "./format";

export type DetailTone = "muted" | "positive" | "negative" | "accent";

const DETAIL_TONE_CLASSES: Record<DetailTone, string> = {
  muted: "text-[var(--dash-text-muted)]",
  positive: "text-[var(--dash-positive)]",
  negative: "text-[var(--dash-negative)]",
  accent: "text-[var(--dash-accent-ink)]",
};

export const dashPrimaryBtn =
  "inline-flex h-9 items-center justify-center gap-2 rounded-[8px] px-4 text-[13px] font-medium cursor-pointer bg-[#171717] text-[#fafafa] hover:bg-[#2a2a2a] dark:bg-[#ededed] dark:text-[#141415] dark:hover:bg-white dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] transition-[color,background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--dash-card)]";

export const dashSecondaryBtn =
  "inline-flex h-9 items-center justify-center gap-2 rounded-[8px] px-4 text-[13px] font-medium cursor-pointer bg-[var(--dash-raised)] text-[var(--dash-text-primary)] border border-[var(--dash-hairline)] hover:border-[var(--dash-hairline-strong)] transition-[color,background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--dash-card)]";

export const dashInputClass =
  "h-9 w-full rounded-[8px] border border-[var(--dash-hairline-strong)] bg-[var(--dash-bg)] px-3 text-[14px] text-[var(--dash-text-primary)] placeholder:text-[var(--dash-text-muted)] shadow-none transition-[border-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:border-[var(--dash-accent)] focus-visible:ring-2 focus-visible:ring-[var(--dash-accent-soft)] focus-visible:outline-none dark:bg-[var(--dash-bg)]";

export const dashTableContainerClass =
  "w-full max-w-full rounded-[10px] border border-[var(--dash-hairline)] overflow-hidden";

export const dashTableHeadRowClass =
  "bg-[var(--dash-raised)]/60 border-b border-[var(--dash-hairline)] hover:bg-[var(--dash-raised)]/60";

export const dashTableHeadClass =
  "h-10 px-3 first:pl-4 last:pr-4 text-[12px] font-normal text-[var(--dash-text-muted)]";

export const dashTableRowClass =
  "h-11 border-b border-[var(--dash-hairline)] last:border-b-0 transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[var(--dash-raised)]/50 data-[state=selected]:bg-[var(--dash-accent-soft)] focus-within:ring-1 focus-within:ring-inset focus-within:ring-[var(--dash-accent)]";

export const dashTableCellClass =
  "px-3 first:pl-4 last:pr-4 py-2.5 text-[14px] text-[var(--dash-text-primary)]";

export function StatCard({
  label,
  value,
  unit,
  detail,
  detailTone = "muted",
  className,
}: {
  label: string;
  value: string | number;
  unit?: string;
  detail: React.ReactNode;
  detailTone?: DetailTone;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-[12px] border border-[var(--dash-hairline)] bg-[var(--dash-card)] p-5 shadow-[var(--dash-shadow-sm)] flex flex-col justify-between gap-3",
        className,
      )}
    >
      <p className="text-[13px] text-[var(--dash-text-secondary)] font-normal leading-snug">
        {label}
      </p>
      <div className="space-y-1.5">
        <p className="text-[28px] leading-none font-medium tabular-nums text-[var(--dash-text-primary)]">
          {value}
          {unit ? (
            <span className="text-[14px] font-normal text-[var(--dash-text-muted)] ml-1.5">
              {unit}
            </span>
          ) : null}
        </p>
        <p
          className={cn(
            "text-[12px] font-mono tabular-nums leading-4",
            DETAIL_TONE_CLASSES[detailTone],
          )}
        >
          {detail}
        </p>
      </div>
    </div>
  );
}

export function Panel({
  id,
  className,
  children,
}: {
  id?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className={cn(
        "min-w-0 rounded-[14px] border border-[var(--dash-hairline)] bg-[var(--dash-card)] shadow-[var(--dash-shadow-sm)] overflow-hidden",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function PanelHeader({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "px-6 py-4 border-b border-[var(--dash-hairline)] flex flex-wrap items-center justify-between gap-3",
        className,
      )}
    >
      <div className="min-w-0">
        <h2 className="text-[15px] font-medium text-[var(--dash-text-primary)] leading-snug">
          {title}
        </h2>
        {description ? (
          <p className="text-[13px] text-[var(--dash-text-secondary)] mt-0.5 leading-snug">
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function PanelBody({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <div className={cn("p-6", className)}>{children}</div>;
}

export function CapacityCell({
  booked,
  capacity,
}: {
  booked?: number;
  capacity: number;
}) {
  const ratio =
    booked !== undefined && capacity > 0
      ? Math.min(1, Math.max(0, booked / capacity))
      : 0;
  const fillPct = Math.round(ratio * 100);
  const isNearFull = booked !== undefined && ratio >= 0.75;

  return (
    <div className="flex items-center gap-2">
      <span className="font-mono text-[12px] tabular-nums text-[var(--dash-text-secondary)] min-w-[46px]">
        {formatSeatCount(booked, capacity)}
      </span>
      {booked !== undefined ? (
        <div
          aria-hidden="true"
          className="h-1 w-9 rounded-full bg-[var(--dash-raised)] overflow-hidden shrink-0"
        >
          <div
            className="h-full rounded-full transition-[width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              width: `${fillPct}%`,
              backgroundColor: isNearFull
                ? "var(--dash-accent)"
                : "var(--dash-text-muted)",
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
