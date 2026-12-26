import { getCategoryValues } from "../scoring/category_values";
import type { ScoreLineItem } from "../scoring/event_scores";

/**
 * What each category did at a final event, for the player results page. Pure,
 * so it is tested without a database.
 *
 * Everything comes from the scores that Finalize saved. A category's setup can
 * change after that, so its current formula or points are not used.
 */

export type SavedScore<PickId extends string, CategoryId extends string> = {
  pick: PickId;
  /** The categories the player chose. Global categories are not in this list. */
  categories: readonly CategoryId[];
  lineItems: readonly ScoreLineItem<CategoryId>[];
};

export type CategoryResult<PickId extends string> = {
  /** The number of submissions that chose the category. Null for a global category. */
  picks: number | null;
  /** The points for each winning team. Null for a global category: see `winners`. */
  value: number | null;
  /** `points` is null when no player picked the team, so no points were saved for it. */
  winners: { team: number; points: number | null }[];
  /** The submissions that won a least unique category. */
  leastUnique: { pick: PickId; points: number }[];
};

export function getCategoryResults<PickId extends string, CategoryId extends string>({
  categories,
  scores,
}: {
  categories: readonly {
    id: CategoryId;
    isGlobal: boolean;
    /** The saved winners. Null when there are none that match the category's setup. */
    winners: readonly number[] | null;
  }[];
  scores: readonly SavedScore<PickId, CategoryId>[];
}): Map<CategoryId, CategoryResult<PickId>> {
  const chosenIds = new Set(
    categories.filter((category) => !category.isGlobal).map((category) => category.id),
  );
  const { values } = getCategoryValues({
    categoryIds: [...chosenIds],
    submissions: scores.map((score) => ({
      categoryIds: score.categories.filter((id) => chosenIds.has(id)),
    })),
  });

  return new Map(
    categories.map(({ id, winners }) => {
      const teamPoints = new Map<number, number>();
      const leastUnique: { pick: PickId; points: number }[] = [];
      for (const score of scores) {
        for (const item of score.lineItems) {
          if (item.type === "category" && item.category === id) {
            teamPoints.set(item.team, item.amount);
          }
          if (item.type === "leastUnique" && item.category === id) {
            leastUnique.push({ pick: score.pick, points: item.amount });
          }
        }
      }
      const value = values.get(id);
      const teams = [...new Set([...(winners ?? []), ...teamPoints.keys()])].toSorted(
        (a, b) => a - b,
      );
      return [
        id,
        {
          picks: value?.picks ?? null,
          value: value?.value ?? null,
          winners: teams.map((team) => ({
            team,
            points: value?.value ?? teamPoints.get(team) ?? null,
          })),
          leastUnique,
        },
      ];
    }),
  );
}
