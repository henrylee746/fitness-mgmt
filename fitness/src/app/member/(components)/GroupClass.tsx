"use client";

import { DataTable } from "./data-table";
import { sessionColumns } from "./columns";
import {
  Booking,
  ClassSessionWithRoomAndTrainer,
  MemberWithBookingsAndMetrics,
} from "@/lib/types";
import { registerSessions } from "@/lib/actions";
import { useActionState, useCallback, useState } from "react";
import { Loader } from "@/components/ui/loader";
import {
  Panel,
  PanelBody,
  PanelHeader,
  dashPrimaryBtn,
} from "@/components/dashboard/DashboardPrimitives";

export const GroupClass = ({
  sessions,
  member,
}: {
  sessions: ClassSessionWithRoomAndTrainer[];
  member: MemberWithBookingsAndMetrics | null;
}) => {
  const sessionIds = member
    ? member.bookings.map((booking: Booking) => booking.classSessionId)
    : [];
  const filteredSessions = sessions.filter(
    (session) => !sessionIds.includes(session.id),
  );
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [state, formAction, isPending] = useActionState(registerSessions, {
    success: true,
  });

  const handleSelectionChange = useCallback((selected: string[]) => {
    setSelectedIds(selected);
  }, []);

  return (
    <Panel id="classes">
      <PanelHeader
        title="Available group classes"
        description="Select one or more upcoming sessions to register"
        action={
          <span className="font-mono text-[12px] tabular-nums text-[var(--dash-text-muted)]">
            {filteredSessions.length} open
          </span>
        }
      />
      <PanelBody>
        <DataTable
          columns={sessionColumns}
          data={filteredSessions}
          onSelectionChange={handleSelectionChange}
        />
        <form action={formAction}>
          {selectedIds.map((id) => (
            <input key={id} type="hidden" name="sessionIds" value={id} />
          ))}
          <input type="hidden" name="memberId" value={String(member?.id ?? "")} />
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-h-5">
              {!state.success && state.error ? (
                <p className="text-[13px] text-[var(--dash-negative)]">
                  {state.error}
                </p>
              ) : (
                <p className="font-mono text-[12px] tabular-nums text-[var(--dash-text-muted)]">
                  {selectedIds.length === 0
                    ? "Select classes above to book"
                    : `${selectedIds.length} ${selectedIds.length === 1 ? "class" : "classes"} selected`}
                </p>
              )}
            </div>
            <button
              type="submit"
              className={dashPrimaryBtn}
              disabled={selectedIds.length === 0 || isPending}
            >
              {isPending ? <Loader /> : "Register"}
            </button>
          </div>
        </form>
      </PanelBody>
    </Panel>
  );
};
