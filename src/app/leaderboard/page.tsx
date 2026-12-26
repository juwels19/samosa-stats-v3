import Leaderboard from "@/components/leaderboard/leaderboard";
import { requireApprovedUser } from "@/lib/admin";

export const metadata = {
  title: "Leaderboard",
  description: "Season standings from the final event results",
};

export default async function LeaderboardPage() {
  await requireApprovedUser();

  return <Leaderboard />;
}
