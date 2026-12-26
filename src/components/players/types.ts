import type { FunctionReturnType } from "convex/server";

import type { api } from "../../../convex/_generated/api";

export type PlayerHistoryData = NonNullable<FunctionReturnType<typeof api.playerHistory.get>>;
export type HistorySeason = PlayerHistoryData["seasons"][number];
export type HistoryEntry = HistorySeason["entries"][number];
