import { Chip } from "@heroui/react";
import { CheckIcon } from "lucide-react";

import type { PlayerResultsData, ResultsCategory, ResultsSubmission } from "./types";

/** The winners and points of each category, and the award deduction. */
export default function CategoryResults({
  categories,
  submissions,
  own,
  teamNames,
  deductionAward,
}: {
  categories: readonly ResultsCategory[];
  submissions: readonly ResultsSubmission[];
  /** The current player's submission. Its winning picks get a check mark. */
  own: ResultsSubmission | undefined;
  teamNames: ReadonlyMap<number, string>;
  deductionAward: PlayerResultsData["deductionAward"];
}) {
  const ownTeams = new Set(own?.teams ?? []);
  const ownCategories = new Set(own?.categories ?? []);
  const submissionNames = new Map(
    submissions.map((submission) => [submission.pick, submission.name]),
  );
  const isOwnWin = (category: ResultsCategory, team: number) =>
    ownTeams.has(team) && (category.isGlobal || ownCategories.has(category._id));

  const renderCategory = (category: ResultsCategory) => {
    const { result } = category;
    const winners = result?.winners ?? [];
    const leastUnique = result?.leastUnique ?? [];
    return (
      <li key={category._id} className="flex flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="min-w-0 text-sm font-medium text-pretty">{category.text}</h3>
          {result !== null && result.value !== null && result.picks !== null ? (
            <span className="shrink-0 text-xs text-muted tabular-nums">
              {formatPoints(result.value)} · {result.picks}{" "}
              {result.picks === 1 ? "pick" : "picks"}
            </span>
          ) : null}
        </div>
        {category.scoringDescription ? (
          <p className="text-xs whitespace-pre-wrap text-muted">{category.scoringDescription}</p>
        ) : null}
        {winners.length === 0 && leastUnique.length === 0 ? (
          <p className="text-sm text-muted">No winners</p>
        ) : (
          <ul className="flex flex-wrap gap-2" aria-label={`Winners of ${category.text}`}>
            {winners.map(({ team, points }) => (
              <li key={team} className="max-w-full">
                <TeamChip
                  team={team}
                  name={teamNames.get(team)}
                  isOwn={isOwnWin(category, team)}
                  points={category.isGlobal ? points : null}
                />
              </li>
            ))}
            {leastUnique.map(({ pick, points }) => (
              <li key={pick} className="max-w-full">
                <Chip variant="soft" color="warning" className="max-w-full">
                  <span className="truncate font-medium">
                    {submissionNames.get(pick) ?? "Unknown submission"}
                  </span>
                  <span className="shrink-0 tabular-nums">· {formatPoints(points)}</span>
                </Chip>
              </li>
            ))}
          </ul>
        )}
      </li>
    );
  };

  const chosen = categories.filter((category) => !category.isGlobal);
  const global = categories.filter((category) => category.isGlobal);

  return (
    <div className="flex min-w-0 flex-col gap-8">
      <CategorySection
        title="Category winners"
        description={
          own
            ? "A check mark shows the winners you picked."
            : "The teams that won each category."
        }
      >
        {chosen.map(renderCategory)}
      </CategorySection>
      {global.length > 0 ? (
        <CategorySection
          title="Global categories"
          description="These apply to every player. No one picks them."
        >
          {global.map(renderCategory)}
        </CategorySection>
      ) : null}
      {deductionAward ? (
        <CategorySection
          title="Deduction award"
          description={`Each picked team that won it gives ${formatPoints(deductionAward.amount)}.`}
        >
          <li className="flex flex-col gap-2 p-4">
            <h3 className="text-sm font-medium">{deductionAward.name}</h3>
            {deductionAward.winners.length === 0 ? (
              <p className="text-sm text-muted">No winners</p>
            ) : (
              <ul className="flex flex-wrap gap-2" aria-label={`Winners of ${deductionAward.name}`}>
                {deductionAward.winners.map((team) => (
                  <li key={team} className="max-w-full">
                    <Chip
                      variant="soft"
                      color={ownTeams.has(team) ? "danger" : "default"}
                      className="max-w-full"
                    >
                      <span className="font-semibold tabular-nums">{team}</span>
                      <span className="truncate">{teamNames.get(team)}</span>
                      {ownTeams.has(team) ? <span className="shrink-0">· your pick</span> : null}
                    </Chip>
                  </li>
                ))}
              </ul>
            )}
          </li>
        </CategorySection>
      ) : null}
    </div>
  );
}

function CategorySection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h2 className="font-semibold">{title}</h2>
        <p className="text-sm text-muted">{description}</p>
      </div>
      <ul className="divide-y divide-separator overflow-hidden rounded-2xl border border-border bg-surface">
        {children}
      </ul>
    </section>
  );
}

function TeamChip({
  team,
  name,
  isOwn,
  points,
}: {
  team: number;
  name: string | undefined;
  isOwn: boolean;
  /** Shown for a global category, where each team can give different points. */
  points: number | null;
}) {
  return (
    <Chip variant="soft" color={isOwn ? "success" : "default"} className="max-w-full">
      {isOwn ? <CheckIcon className="size-3 shrink-0" aria-label="You picked this winner" /> : null}
      <span className="font-semibold tabular-nums">{team}</span>
      {name ? <span className="truncate">{name}</span> : null}
      {points === null ? null : (
        <span className="shrink-0 tabular-nums">· {formatPoints(points)}</span>
      )}
    </Chip>
  );
}

function formatPoints(points: number) {
  return `${points} ${Math.abs(points) === 1 ? "pt" : "pts"}`;
}
