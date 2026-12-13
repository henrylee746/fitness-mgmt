"use client";

import { AdminMemberSummary } from "@/lib/types";
import {
  Panel,
  PanelBody,
  PanelHeader,
} from "@/components/dashboard/DashboardPrimitives";
import { memberColumns } from "./members/columns";
import { DataTable } from "./members/data-table";

export const MemberManagement = ({
  members,
}: {
  members: AdminMemberSummary[];
}) => {
  return (
    <Panel id="member-management">
      <PanelHeader
        title="Members"
        description="Organization members, roles, and booking counts"
        action={
          <span className="font-mono text-[12px] tabular-nums text-[var(--dash-text-muted)]">
            {members.length} {members.length === 1 ? "member" : "members"}
          </span>
        }
      />
      <PanelBody>
        <DataTable columns={memberColumns} data={members} />
      </PanelBody>
    </Panel>
  );
};
