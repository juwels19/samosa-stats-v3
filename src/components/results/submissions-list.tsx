"use client";

import { Chip, Disclosure, buttonVariants } from "@heroui/react";
import Link from "next/link";

import ScoreBreakdown, { Points } from "@/components/scores/score-breakdown";
import { getPlayerRoute } from "@/lib/routes";
import { cn } from "@/lib/utils";
import type { ResultsCategory, ResultsSubmission } from "./types";

/** Every submission. When final, best first, with its rank and points. */
export default function SubmissionsList({
  submissions,
  categories,
  teamNames,
  isFinal,
}: {
  submissions: readonly ResultsSubmission[];
  categories: readonly ResultsCategory[];
  teamNames: ReadonlyMap<number, string>;
  isFinal: boolean;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <h2 className="font-semibold">
        {isFinal ? "Scores" : "Picks"}{" "}
        <span className="font-normal text-muted tabular-nums">{submissions.length}</span>
      </h2>
      <ol className="divide-y divide-separator overflow-hidden rounded-2xl border border-border bg-surface">
        {submissions.map((submission) => (
          <li key={submission.pick} className={cn(submission.isCurrentUser && "bg-accent-soft")}>
            <Disclosure>
              <Disclosure.Heading>
                <Disclosure.Trigger className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left">
                  {submission.score ? (
                    <span
                      className={cn(
                        "w-7 shrink-0 text-center font-heading text-lg font-bold tabular-nums",
                        submission.score.rank > 3 && "text-muted",
                      )}
                    >
                      {submission.score.rank}
                    </span>
                  ) : null}
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="flex items-center gap-2">
                      <span className="truncate font-medium">{submission.name}</span>
                      {submission.isRandom ? (
                        <Chip size="sm" variant="soft">
                          Random
                        </Chip>
                      ) : null}
                    </span>
                    <span className="truncate text-xs text-muted">
                      {submission.playerName}
                      {submission.isCurrentUser ? " (you)" : ""}
                    </span>
                  </span>
                  {submission.score ? (
                    <Points
                      amount={submission.score.total}
                      className="text-base font-semibold"
                    />
                  ) : null}
                  <Disclosure.Indicator />
                </Disclosure.Trigger>
              </Disclosure.Heading>
              <Disclosure.Content>
                <Disclosure.Body className="px-4 pb-4">
                  <ScoreBreakdown
                    teams={submission.teams}
                    categoryIds={submission.categories}
                    lineItems={submission.score?.lineItems ?? null}
                    categories={categories}
                    teamNames={teamNames}
                  />
                  <Link
                    href={getPlayerRoute(submission.user)}
                    className={buttonVariants({ size: "sm", variant: "secondary", className: "mt-4" })}
                  >
                    {submission.isCurrentUser ? "Your" : `${submission.playerName}'s`} pick history
                  </Link>
                </Disclosure.Body>
              </Disclosure.Content>
            </Disclosure>
          </li>
        ))}
      </ol>
    </section>
  );
}
