"use client";

import { Chip, Disclosure } from "@heroui/react";
import type { FunctionReturnType } from "convex/server";

import type { api } from "../../../convex/_generated/api";
import ScoreAdjustmentField from "./score-adjustment-field";
import ScoreBreakdown, { Points } from "./score-breakdown";
import type { EventScoringCategory } from "./types";

type Score = FunctionReturnType<typeof api.results.getEventResults>["scores"][number];

/** Each submission's score, highest first, with its picks and line items. */
export default function EventScoresTable({
  scores,
  categories,
  teamNames,
  canAdjust,
}: {
  scores: Score[];
  categories: readonly EventScoringCategory[];
  teamNames: ReadonlyMap<number, string>;
  /** True while the results are draft: an admin can change each score. */
  canAdjust: boolean;
}) {
  if (scores.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-border py-10 text-center text-sm text-muted">
        No submissions for this event.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-separator overflow-hidden rounded-2xl border border-border bg-surface">
      {scores.map((score) => (
        <li key={score.pick}>
          <Disclosure>
            <Disclosure.Heading>
              <Disclosure.Trigger className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left">
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="flex items-center gap-2">
                    <span className="truncate font-medium">{score.name}</span>
                    {score.isMock ? (
                      <Chip size="sm" variant="soft">
                        Mock
                      </Chip>
                    ) : null}
                  </span>
                  <span className="truncate text-xs text-muted tabular-nums">
                    Teams {score.teams.join(", ")} · {score.categories.length}{" "}
                    {score.categories.length === 1 ? "category" : "categories"} · uniqueness{" "}
                    {score.uniqueness}
                  </span>
                </div>
                <Points amount={score.total} className="text-base font-semibold" />
                <Disclosure.Indicator />
              </Disclosure.Trigger>
            </Disclosure.Heading>
            <Disclosure.Content>
              <Disclosure.Body className="flex flex-col gap-4 px-4 pb-4">
                <ScoreBreakdown
                  teams={score.teams}
                  categoryIds={score.categories}
                  lineItems={score.lineItems}
                  categories={categories}
                  teamNames={teamNames}
                />
                {canAdjust ? (
                  <ScoreAdjustmentField
                    pickId={score.pick}
                    amount={score.lineItems.find((item) => item.type === "adjustment")?.amount ?? 0}
                  />
                ) : null}
              </Disclosure.Body>
            </Disclosure.Content>
          </Disclosure>
        </li>
      ))}
    </ul>
  );
}
