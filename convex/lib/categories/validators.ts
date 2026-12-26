import { v } from "convex/values";

import {
  pointsSourceValidator,
  scoringScriptValidator,
  winnerSourceValidator,
} from "../scoring/validators";

/** The versioned parts of a category. */
export const categoryContentFields = {
  text: v.string(),
  scoringDescription: v.string(),
  /** Not set means the category has no scoring setup yet. */
  winnerSource: v.optional(winnerSourceValidator),
  /** Global categories only: the formula of event values that gives the category's value. */
  valueFormula: v.optional(v.string()),
  /** Global categories only: "script" takes the points from the script. Not set means the formula. */
  pointsSource: v.optional(pointsSourceValidator),
  /** Used when the winners or the points come from a script. */
  script: v.optional(scoringScriptValidator),
};

export const categoryContentValidator = v.object(categoryContentFields);
