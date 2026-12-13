export const SkeletonCard = ({ className = "" }: { className?: string }) => {
  return (
    <div
      className={`rounded-[14px] border border-[var(--dash-hairline,var(--border))] bg-[var(--dash-card,var(--card))] p-6 space-y-4 ${className}`}
    >
      <div className="space-y-2">
        <div className="h-4 w-40 rounded-[6px] bg-[var(--dash-raised,var(--muted))]" />
        <div className="h-3.5 w-64 rounded-[6px] bg-[var(--dash-raised,var(--muted))]" />
      </div>
      <div className="h-48 w-full rounded-[10px] bg-[var(--dash-raised,var(--muted))]" />
    </div>
  );
};
