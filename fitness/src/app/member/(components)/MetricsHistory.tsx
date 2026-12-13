import { HealthMetric } from "@/lib/types";
import { LocalDate } from "@/components/dashboard/LocalDate";
import {
  Panel,
  PanelHeader,
  dashTableCellClass,
  dashTableHeadClass,
  dashTableHeadRowClass,
  dashTableRowClass,
} from "@/components/dashboard/DashboardPrimitives";

/* Every check-in, newest first. `metrics` arrives oldest first. */
export function MetricsHistory({ metrics }: { metrics: HealthMetric[] }) {
  const newestFirst = [...metrics].reverse();

  return (
    <Panel id="history">
      <PanelHeader
        title="Check-in history"
        description="Weight and target for every entry"
      />
      {newestFirst.length < 2 ? (
        <p className="px-6 py-10 text-center text-[14px] text-[var(--dash-text-secondary)]">
          Submit more check-ins to see your history
        </p>
      ) : (
        <div className="max-h-72 overflow-y-auto">
          <table className="w-full text-left">
            <thead>
              <tr className={dashTableHeadRowClass}>
                <th scope="col" className={dashTableHeadClass}>
                  Date
                </th>
                <th scope="col" className={dashTableHeadClass}>
                  Weight
                </th>
                <th scope="col" className={dashTableHeadClass}>
                  Target
                </th>
              </tr>
            </thead>
            <tbody>
              {newestFirst.map((entry) => (
                <tr key={entry.id} className={dashTableRowClass}>
                  <td className={`${dashTableCellClass} font-mono tabular-nums`}>
                    <LocalDate value={entry.timestamp} format="isoDate" />
                  </td>
                  <td className={`${dashTableCellClass} tabular-nums`}>
                    {entry.weight} lbs
                  </td>
                  <td
                    className={`${dashTableCellClass} tabular-nums text-[var(--dash-text-secondary)]`}
                  >
                    {entry.weightGoal} lbs
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
