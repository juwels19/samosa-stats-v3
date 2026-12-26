import type { ResultsSubmission } from "./types";

/** The current player's rank, score and standings points at a final event. */
export default function YourResult({
  own,
  submissions,
  givesStandingsPoints,
}: {
  own: ResultsSubmission | undefined;
  submissions: readonly ResultsSubmission[];
  /** False for a mock event. */
  givesStandingsPoints: boolean;
}) {
  if (own === undefined || own.score === null) {
    return (
      <p className="rounded-3xl bg-surface p-5 text-sm text-muted">
        You did not submit picks for this event.
      </p>
    );
  }

  const { rank, total, standingsPoints } = own.score;
  const isTied = submissions.filter((submission) => submission.score?.rank === rank).length > 1;

  return (
    <section
      aria-label="Your result"
      className="flex flex-col gap-4 rounded-3xl bg-accent p-5 text-accent-foreground sm:flex-row sm:items-center sm:justify-between lg:p-6"
    >
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="text-xs font-medium opacity-85">Your result</h2>
        <p className="font-heading text-3xl font-bold tracking-tight tabular-nums">
          {isTied ? "Tied " : ""}
          {formatOrdinal(rank)}{" "}
          <span className="text-lg font-medium opacity-85">of {submissions.length}</span>
        </p>
        <p className="truncate text-sm opacity-85">{own.name}</p>
      </div>
      <dl className="grid grid-cols-2 gap-6 sm:flex sm:gap-8 sm:text-right">
        <Stat label="Event score" value={total} />
        {givesStandingsPoints ? (
          <Stat label="Leaderboard points" value={standingsPoints} />
        ) : null}
      </dl>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs opacity-85">{label}</dt>
      <dd className="text-2xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

/** 1st, 2nd, 3rd, 4th, 11th, 21st. */
function formatOrdinal(n: number) {
  const suffixes: Partial<Record<Intl.LDMLPluralRule, string>> = {
    one: "st",
    two: "nd",
    few: "rd",
  };
  return `${n}${suffixes[new Intl.PluralRules("en-CA", { type: "ordinal" }).select(n)] ?? "th"}`;
}
