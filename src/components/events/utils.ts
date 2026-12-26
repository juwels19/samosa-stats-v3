import { format, isValid, parseISO } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";

import { EVENT_TIME_ZONE } from "../../../convex/lib/events/constants";

export function formatEventDate(date: string) {
  const parsedDate = parseISO(date.includes("T") ? date : `${date}T00:00:00`);

  if (!isValid(parsedDate)) {
    return date;
  }

  return format(parsedDate, "EEE, MMM d, yyyy");
}

/** "Fri, Mar 5 at 12:00 PM ET". All event steps run on Eastern time. */
export function formatEasternTime(time: number) {
  return `${formatInTimeZone(time, EVENT_TIME_ZONE, "EEE, MMM d 'at' h:mm a")} ET`;
}

export function isEventCodeReady(eventCode: string) {
  const trimmedEventCode = eventCode.trim();
  return /^[a-zA-Z0-9]{2,}$/.test(trimmedEventCode) && trimmedEventCode.length >= 5;
}

/** "Mar 19 to 21" or "Mar 30 to Apr 2". */
export function formatDateRange(startDate: string, endDate: string) {
  const start = new Date(`${startDate.slice(0, 10)}T12:00:00`);
  const end = new Date(`${endDate.slice(0, 10)}T12:00:00`);
  const startMonth = start.toLocaleDateString("en-CA", { month: "short" });
  const endMonth = end.toLocaleDateString("en-CA", { month: "short" });
  return startMonth === endMonth
    ? `${startMonth} ${start.getDate()} to ${end.getDate()}`
    : `${startMonth} ${start.getDate()} to ${endMonth} ${end.getDate()}`;
}
