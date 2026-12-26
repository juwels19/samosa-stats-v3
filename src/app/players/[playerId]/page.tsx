import BackLink from "@/components/common/back-link";
import PlayerHistory from "@/components/players/player-history";
import { requireApprovedUser } from "@/lib/admin";
import { ROUTES } from "@/lib/routes";

export const metadata = {
  title: "Pick History",
  description: "A player's picks and scores at every event",
};

export default async function PlayerHistoryPage({
  params,
}: {
  params: Promise<{ playerId: string }>;
}) {
  await requireApprovedUser();

  const { playerId } = await params;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col px-4 pt-2 pb-10 sm:px-6 sm:pt-4">
      {playerId === "me" ? (
        <BackLink href={ROUTES.DASHBOARD} label="Dashboard" />
      ) : (
        <BackLink href={ROUTES.LEADERBOARD} label="Leaderboard" />
      )}
      <PlayerHistory playerId={playerId} />
    </div>
  );
}
