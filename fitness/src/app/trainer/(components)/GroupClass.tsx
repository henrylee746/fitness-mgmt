"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader } from "@/components/ui/loader";
import { sessionColumns } from "./columns";
import { DataTable } from "./data-table";
import { ClassSessionWithRoomAndTrainer, TrainerSlim } from "@/lib/types";
import {
  Panel,
  PanelBody,
  PanelHeader,
} from "@/components/dashboard/DashboardPrimitives";

export const GroupClass = ({
  sessions,
  trainers,
}: {
  sessions: ClassSessionWithRoomAndTrainer[];
  trainers: TrainerSlim[];
}) => {
  const [filteredData, setFilteredData] = useState(sessions);
  const [selectedTrainer, setSelectedTrainer] = useState("");
  const [loading, setLoading] = useState(false);

  const handleFilter = async (value: string) => {
    setSelectedTrainer(value === "All" ? "" : value);
    try {
      setLoading(true);
      const res = await fetch("/api/trainer/search", {
        method: "POST",
        body: JSON.stringify(value === "All" ? { id: "" } : { id: value }),
        headers: {
          "Content-Type": "application/json",
        },
      });
      if (!res.ok) {
        throw new Error("Failed to filter sessions");
      }
      const nextSessions = await res.json();
      setFilteredData(nextSessions);
    } catch (error) {
      toast.error(
        `Failed to filter sessions: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Panel id="classes">
      <PanelHeader
        title="Upcoming group classes"
        description="Filter scheduled sessions by trainer"
        action={
          <div className="flex items-center gap-2">
            {loading ? <Loader /> : null}
            <Select
              value={selectedTrainer}
              onValueChange={handleFilter}
              disabled={loading}
            >
              <SelectTrigger
                aria-label="Filter by trainer"
                className="w-48 h-9 rounded-[8px] border-[var(--dash-hairline-strong)] bg-[var(--dash-bg)] text-[13px] text-[var(--dash-text-primary)] shadow-none"
              >
                <SelectValue placeholder="All trainers" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectLabel>Trainers</SelectLabel>
                  <SelectItem value="All">All trainers</SelectItem>
                  {trainers.map((trainer) => (
                    <SelectItem key={trainer.id} value={String(trainer.id)}>
                      {trainer.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        }
      />
      <PanelBody>
        <DataTable columns={sessionColumns} data={filteredData} />
      </PanelBody>
    </Panel>
  );
};
