"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { IconZoomCheck } from "@tabler/icons-react";
import React, { useState, useRef, useEffect } from "react";
import { MemberInfo } from "@/lib/types";
import { toast } from "sonner";
import { Loader } from "@/components/ui/loader";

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
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(false);
  const cooldownTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (cooldownTimer.current) clearTimeout(cooldownTimer.current);
    };
  }, []);

  //async function for looking up member by name (calls /api/member/search)
  /*would normally use this as a server action 
    can be used for multiple purposes */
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
        toast.error(`Failed to search members: ${message}`);
        setResults([]);
        setNotFound("");
        return;
      }

      if (data.length === 0) {
        setResults([]);
        setNotFound("No results found.");
      } else {
        setResults(data);
        setNotFound("");
      }
    } catch (error) {
      toast.error(
        `Failed to search members: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    } finally {
      setLoading(false);
      setCooldown(true);
      if (cooldownTimer.current) clearTimeout(cooldownTimer.current);
      cooldownTimer.current = setTimeout(() => setCooldown(false), 3000);
    }
  };

  return (
    <Card className="w-full xl:max-w-xl md:max-w-lg max-w-xs">
      <form onSubmit={handleSubmit}>
        <CardHeader>
          <CardTitle className="flex gap-2 items-center">
            <span
              style={{ fontFamily: "var(--font-display)" }}
              className="font-black uppercase tracking-wide text-2xl leading-none"
            >
              Member Search
            </span>
            <IconZoomCheck className="text-primary" />
          </CardTitle>
          <CardDescription className="text-xs tracking-wider uppercase">
            Search members by name to view their current weight goal and last
            measured weight.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 p-4">
          <div className="flex gap-2">
            <Input
              type="text"
              placeholder="Henry Lee"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />

            <Button
              type="submit"
              variant="outline"
              disabled={loading || !query || cooldown}
              className="rounded-none font-bold tracking-widest uppercase"
            >
              {loading ? <Loader /> : "Search"}
            </Button>
          </div>

          {/* Render results */}
          {results.length > 0 ? (
            <ul className="flex flex-col gap-2">
              {results.map((member) => (
                <li
                  key={member.email}
                  className="py-2 border-l-2 border-primary/50 pl-3"
                >
                  {member.firstName} {member.lastName} - {member.email}
                  <p className="text-muted-foreground text-sm font-mono">
                    Weight: {member?.weight ?? "N/A"}
                  </p>
                  <p className="text-muted-foreground text-sm font-mono">
                    Weight Target: {member?.weightGoal ?? "N/A"}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground text-sm">{notFound}</p>
          )}
        </CardContent>
      </form>
    </Card>
  );
};
