import BackLink from "@/components/common/back-link";
import PlayerResults from "@/components/results/player-results";
import { requireApprovedUser } from "@/lib/admin";
import { ROUTES } from "@/lib/routes";

export const metadata = {
  title: "Event Results",
  description: "Scores, picks and category winners for an event",
};

export default async function EventResultsPage({
  params,
}: {
  params: Promise<{ eventCode: string }>;
}) {
  await requireApprovedUser();

  const { eventCode } = await params;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col px-4 pt-2 pb-10 sm:px-6 sm:pt-4">
      <BackLink href={ROUTES.DASHBOARD} label="Dashboard" />
      <PlayerResults eventCode={eventCode} />
    </div>
  );
}
