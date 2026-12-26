export const ROUTES = {
  HOME: "/",
  DASHBOARD: "/dashboard",
  SIGN_IN: "/sign-in",
  WAITLIST: "/waitlist",
  LEADERBOARD: "/leaderboard",
  APPROVALS: "/approvals",
  SETTINGS: "/settings",
  PICKS: "/picks",
  SCORES: "/scores",
  RESULTS: "/results",
  PLAYERS: "/players",
};

export function getPicksRoute(eventCode: string) {
  return `${ROUTES.PICKS}/${eventCode}`;
}

export function getEventScoresRoute(eventId: string) {
  return `${ROUTES.SCORES}/${eventId}`;
}

/** The player results page of an event. `/scores` is the admin page. */
export function getEventResultsRoute(eventCode: string) {
  return `${ROUTES.RESULTS}/${eventCode}`;
}

/** The history page of a player: a user id, or "me" for the current player. */
export function getPlayerRoute(playerId: string) {
  return `${ROUTES.PLAYERS}/${playerId}`;
}
