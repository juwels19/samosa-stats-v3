import { cn } from "@/lib/utils";
import type { Doc, Id } from "../../../convex/_generated/dataModel";

type LineItem = Doc<"eventScores">["lineItems"][number];

export type BreakdownCategory = { _id: Id<"categories">; text: string; isGlobal: boolean };

/** One submission's teams and categories, and the points that make its score. */
export default function ScoreBreakdown({
  teams,
  categoryIds,
  lineItems,
  categories,
  teamNames,
}: {
  teams: readonly number[];
  /** The categories the player chose. */
  categoryIds: readonly Id<"categories">[];
  /** Null when there is no score to show yet. */
  lineItems: readonly LineItem[] | null;
  /** Every category at the event. */
  categories: readonly BreakdownCategory[];
  teamNames: ReadonlyMap<number, string>;
}) {
  const categoriesById = new Map(categories.map((category) => [category._id, category]));
  const categoryName = (id: Id<"categories">) => categoriesById.get(id)?.text ?? "Removed category";
  const team = (number: number) =>
    teamNames.has(number) ? `${number} ${teamNames.get(number)}` : String(number);
  const describe = (item: LineItem) => {
    switch (item.type) {
      case "category":
        return `${categoryName(item.category)}${
          categoriesById.get(item.category)?.isGlobal ? " (global)" : ""
        } · ${team(item.team)}`;
      case "award":
        return `Deduction award · ${team(item.team)}`;
      case "leastUnique":
        return item.category
          ? `${categoryName(item.category)} (global) · least unique submission`
          : "Least unique submission";
      case "adjustment":
        return "Admin adjustment";
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <PickList
          title="Teams"
          items={teams.map((number) => ({ key: String(number), label: team(number) }))}
        />
        <PickList
          title="Categories"
          items={categoryIds.map((id) => ({ key: id, label: categoryName(id) }))}
        />
      </div>
      {lineItems === null ? null : (
        <section className="flex flex-col gap-1.5">
          <h3 className="text-xs font-medium text-muted">Points</h3>
          {lineItems.length === 0 ? (
            <p className="text-sm text-muted">No points: none of the picks won.</p>
          ) : (
            <ul className="flex flex-col gap-1.5 text-sm">
              {lineItems.map((item, index) => (
                <li key={index} className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 text-pretty text-muted">{describe(item)}</span>
                  <Points amount={item.amount} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

function PickList({
  title,
  items,
}: {
  title: string;
  items: { key: string; label: string }[];
}) {
  return (
    <section className="flex min-w-0 flex-col gap-1.5">
      <h3 className="text-xs font-medium text-muted">
        {title} <span className="tabular-nums">{items.length}</span>
      </h3>
      {items.length === 0 ? (
        <p className="text-sm text-muted">None</p>
      ) : (
        <ul className="flex flex-col gap-1 text-sm">
          {items.map((item) => (
            <li key={item.key} className="text-pretty">
              {item.label}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** "+3", "0" or "-2", green or red. */
export function Points({ amount, className }: { amount: number; className?: string }) {
  return (
    <span
      className={cn(
        "shrink-0 tabular-nums",
        amount > 0 && "text-success",
        amount < 0 && "text-danger",
        className,
      )}
    >
      {amount > 0 ? `+${amount}` : amount}
    </span>
  );
}
