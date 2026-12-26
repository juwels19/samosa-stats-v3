import { formatInTimeZone } from "date-fns-tz";

import {
  DISCORD_EMBED_COLOR,
  DISCORD_ROLE_MENTION,
  EVENT_TIME_ZONE,
  SITE_URL,
} from "./constants";
import type {
  DiscordWebhookPayload,
  EventStatusNotification,
} from "./types";

export type DiscordMessageKind =
  | "SUBMISSIONS_OPEN"
  | "PICK_REMINDER"
  | "SUBMISSIONS_CLOSED"
  | "ONGOING"
  | "RESULTS_FINAL";

export type EventDiscordMessage = DiscordWebhookPayload & {
  content: string;
  embeds: [{ title: string; description: string; color: number }];
};

/**
 * The message for a status change or reminder: a header line that mentions
 * the role, and an embed with the details. The style is the same as v2.
 */
export function getEventDiscordMessage(
  kind: Exclude<DiscordMessageKind, "RESULTS_FINAL">,
  event: EventStatusNotification,
): EventDiscordMessage {
  const picksLink = link(`${SITE_URL}/picks/${event.eventCode.toLowerCase()}`);
  const closes = `Submissions will close at ${formatEasternTime(event.submissionsCloseAt)}.`;

  const { header, title, description } = ((): {
    header: string;
    title: string;
    description: string;
  } => {
    switch (kind) {
      case "SUBMISSIONS_OPEN":
        return {
          header: "Event Submissions OPEN",
          title: `Submissions are now open for ${event.name}!`,
          description: `Login to Samosa Stats and submit your picks!\n\n${closes}\n\n${picksLink}`,
        };
      case "PICK_REMINDER":
        return {
          header: "Pick Submission Reminder",
          title: `Reminder to submit your picks for ${event.name}!`,
          description: `Login to Samosa Stats and submit your picks!\n\n${closes}\n\n${picksLink}`,
        };
      case "SUBMISSIONS_CLOSED":
        return {
          header: "Event Submissions CLOSED",
          title: `GATES ARE NOW CLOSED FOR ${event.name}!`,
          description: `If you didn't submit your picks, too bad... You can still make a random pick until the event starts.\n\n${picksLink}`,
        };
      case "ONGOING":
        return {
          header: "Event LIVE",
          title: `${event.name} is now live!`,
          description: `ALL PICK SUBMISSIONS ARE CLOSED.\n\n${link(SITE_URL)}`,
        };
    }
  })();

  const label = event.isMock ? `${header} (MOCK)` : header;
  return {
    content: `🚨Samosa Stats ${label}🚨 ${DISCORD_ROLE_MENTION}`,
    embeds: [{ title, description, color: DISCORD_EMBED_COLOR }],
  };
}

const MEDALS = ["🥇", "🥈", "🥉"] as const;

/**
 * The message sent when an admin finalizes an event's results: the top 3
 * event ranks with a medal each, and links to the event's results page and the
 * leaderboard. Tied submissions share a rank and a medal.
 */
export function getResultsDiscordMessage(
  event: EventStatusNotification,
  scores: readonly { name: string; total: number }[],
): EventDiscordMessage {
  const podium = rankScores(scores).filter(({ rank }) => rank <= MEDALS.length);
  const lines =
    podium.length === 0
      ? ["No submissions."]
      : podium.map(
          ({ score, rank }) =>
            `${MEDALS[rank - 1]} **${score.name}** · ${score.total} ${Math.abs(score.total) === 1 ? "point" : "points"}`,
        );
  const resultsUrl = `${SITE_URL}/results/${event.eventCode.toLowerCase()}`;
  const header = event.isMock ? "Results FINAL (MOCK)" : "Results FINAL";
  return {
    content: `🚨Samosa Stats ${header}🚨 ${DISCORD_ROLE_MENTION}`,
    embeds: [
      {
        title: `The results for ${event.name} are final!`,
        description: `${lines.join("\n")}\n\nFull results: ${link(resultsUrl)}\nLeaderboard: ${link(`${SITE_URL}/leaderboard`)}`,
        color: DISCORD_EMBED_COLOR,
      },
    ],
  };
}

/** Highest total first. Tied scores share a rank, and the next rank skips: 1, 1, 3. */
function rankScores<Score extends { total: number }>(scores: readonly Score[]) {
  const sorted = scores.toSorted((a, b) => b.total - a.total);
  let rank = 0;
  return sorted.map((score, index) => {
    if (index === 0 || score.total !== sorted[index - 1].total) rank = index + 1;
    return { score, rank };
  });
}

/** `https://samosastats.com/x` to a Markdown link that shows the URL without https://. */
function link(url: string) {
  return `[${url.replace(/^https?:\/\//, "")}](${url})`;
}

/** "9AM Eastern Time on April 10th", or "9:30AM ..." when there are minutes. */
export function formatEasternTime(timestamp: number) {
  const minutes = formatInTimeZone(timestamp, EVENT_TIME_ZONE, "mm");
  const time = formatInTimeZone(
    timestamp,
    EVENT_TIME_ZONE,
    minutes === "00" ? "ha" : "h:mma",
  );
  return `${time} Eastern Time on ${formatInTimeZone(timestamp, EVENT_TIME_ZONE, "MMMM do")}`;
}

export async function postDiscordMessage(
  webhookUrl: string,
  payload: DiscordWebhookPayload,
) {
  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Discord webhook failed with status ${response.status}.`);
  }
}
