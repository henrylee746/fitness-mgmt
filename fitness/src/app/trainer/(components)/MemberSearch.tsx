"use client";

import React, { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Loader } from "@/components/ui/loader";
import { MemberInfo } from "@/lib/types";
import {
  Panel,
  PanelBody,
  PanelHeader,
  dashInputClass,
  dashPrimaryBtn,
} from "@/components/dashboard/DashboardPrimitives";
import { formatWeight } from "@/components/dashboard/format";

const getSearchErrorMessage = (data: unknown, status: number): string => {
  if (
    typeof data === "object" &&
    data !== null &&
    "error" in data &&
    typeof data.error === "string" &&
    data.error
  ) {
    return data.error;
  }
  return `Request failed (${status})`;
};

export const MemberSearch = () => {
  const [results, setResults] = useState<MemberInfo[]>([]);
  const [query, setQuery] = useState("");
  const [notFound, setNotFound] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(false);
  const cooldownTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (cooldownTimer.current) clearTimeout(cooldownTimer.current);
    };
  }, []);

  const failSearch = (message: string) => {
    setResults([]);
    setNotFound("");
    setErrorMessage(message);
    toast.error(`Failed to search members: ${message}`);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      setLoading(true);
      const res = await fetch("/api/member/search", {
        method: "POST",
        body: JSON.stringify({ name: query }),
        headers: {
          "Content-Type": "application/json",
        },
      });

      const data: unknown = await res.json().catch(() => null);

      if (!res.ok || !Array.isArray(data)) {
        const message = !res.ok
          ? getSearchErrorMessage(data, res.status)
          : "Unexpected response format";
        failSearch(message);
        return;
      }

      setErrorMessage("");
      if (data.length === 0) {
        setResults([]);
        setNotFound("No matching members found");
      } else {
        setResults(data as MemberInfo[]);
        setNotFound("");
      }
    } catch (error) {
      failSearch(error instanceof Error ? error.message : "Unknown error");
    } finally {
      setLoading(false);
      setCooldown(true);
      if (cooldownTimer.current) clearTimeout(cooldownTimer.current);
      cooldownTimer.current = setTimeout(() => setCooldown(false), 3000);
    }
  };

  return (
    <Panel id="member-lookup">
      <PanelHeader
        title="Member lookup"
        description="Inspect current weight and target goal by name"
      />
      <PanelBody className="space-y-4">
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[var(--dash-text-muted)]"
              strokeWidth={1.5}
            />
            <Input
              type="text"
              aria-label="Search member by name"
              placeholder="Search by first or last name"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className={`${dashInputClass} pl-9`}
            />
          </div>

          <button
            type="submit"
            disabled={loading || !query.trim() || cooldown}
            className={dashPrimaryBtn}
          >
            {loading ? <Loader /> : "Search"}
          </button>
        </form>

        {errorMessage ? (
          <p
            role="alert"
            className="text-[13px] text-[var(--dash-negative)] py-2"
          >
            {errorMessage}
          </p>
        ) : results.length > 0 ? (
          <ul className="space-y-3">
            {results.map((member) => {
              const hasMetrics =
                member.weight !== null && member.weightGoal !== null;
              const delta = hasMetrics
                ? member.weightGoal! - member.weight!
                : null;
              return (
                <li
                  key={member.email}
                  className="rounded-[10px] border border-[var(--dash-hairline)] bg-[var(--dash-bg)] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-[14px] font-medium text-[var(--dash-text-primary)]">
                      {member.firstName} {member.lastName}
                    </p>
                    <p className="text-[12px] text-[var(--dash-text-muted)] truncate">
                      {member.email}
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-3 pt-2 border-t border-[var(--dash-hairline)]">
                    <div>
                      <p className="text-[12px] text-[var(--dash-text-muted)]">
                        Current
                      </p>
                      <p className="text-[14px] font-mono font-medium tabular-nums text-[var(--dash-text-primary)] mt-0.5">
                        {formatWeight(member.weight)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[12px] text-[var(--dash-text-muted)]">
                        Target
                      </p>
                      <p className="text-[14px] font-mono font-medium tabular-nums text-[var(--dash-text-primary)] mt-0.5">
                        {formatWeight(member.weightGoal)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[12px] text-[var(--dash-text-muted)]">
                        Remaining
                      </p>
                      <p
                        className="text-[14px] font-mono font-medium tabular-nums mt-0.5"
                        style={{
                          color:
                            delta === null
                              ? "var(--dash-text-muted)"
                              : delta === 0
                                ? "var(--dash-positive)"
                                : "var(--dash-accent-ink)",
                        }}
                      >
                        {delta === null
                          ? "No metrics"
                          : delta === 0
                            ? "On target"
                            : `${delta > 0 ? "+" : ""}${delta} lbs`}
                      </p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : notFound ? (
          <p className="text-[13px] text-[var(--dash-text-muted)] py-2">
            {notFound}
          </p>
        ) : (
          <p className="text-[13px] text-[var(--dash-text-muted)] py-2">
            Enter a member name to view their latest weight log
          </p>
        )}
      </PanelBody>
    </Panel>
  );
};
