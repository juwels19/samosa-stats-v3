import type { FunctionReturnType } from "convex/server";

import type { api } from "../../../convex/_generated/api";

export type PlayerResultsData = NonNullable<
  FunctionReturnType<typeof api.playerResults.getForEvent>
>;
export type ResultsSubmission = PlayerResultsData["submissions"][number];
export type ResultsCategory = PlayerResultsData["categories"][number];
