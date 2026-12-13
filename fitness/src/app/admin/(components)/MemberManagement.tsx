"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { IconUsers } from "@tabler/icons-react";
import { AdminMemberSummary } from "@/lib/types";
import { memberColumns } from "./members/columns";
import { DataTable } from "./members/data-table";

export const MemberManagement = ({
  members,
}: {
  members: AdminMemberSummary[];
}) => {
  return (
    <Card className="w-full xl:max-w-3xl sm:max-w-xl max-w-xs">
      <CardHeader>
        <CardTitle className="flex gap-2 items-center">
          <span
            style={{ fontFamily: "var(--font-display)" }}
            className="font-black uppercase tracking-wide text-2xl leading-none"
          >
            Members
          </span>
          <IconUsers className="text-primary" />
        </CardTitle>
        <CardDescription className="text-xs tracking-wider uppercase">
          View organization members, roles, and booking counts
        </CardDescription>
      </CardHeader>
      <CardContent>
        <DataTable columns={memberColumns} data={members} />
      </CardContent>
    </Card>
  );
};
