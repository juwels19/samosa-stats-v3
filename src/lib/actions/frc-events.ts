"use server";

import { toActionResult } from "@/lib/action-result";
import {
  getEventForYearAndCode,
  getEventsForYear,
  getGameNameForYear,
  getTeamsForYearAndCode,
} from "@/lib/fetch/frc-events";

/** The FRC Events API for the browser. The API credentials stay on the server. */

export async function loadGameName(year: string) {
  return await toActionResult(() => getGameNameForYear(year));
}

export async function loadEvent(args: Parameters<typeof getEventForYearAndCode>[0]) {
  return await toActionResult(() => getEventForYearAndCode(args));
}

export async function loadTeams(args: Parameters<typeof getTeamsForYearAndCode>[0]) {
  return await toActionResult(() => getTeamsForYearAndCode(args));
}

export async function loadSeasonEvents(args: Parameters<typeof getEventsForYear>[0]) {
  return await toActionResult(() => getEventsForYear(args));
}
