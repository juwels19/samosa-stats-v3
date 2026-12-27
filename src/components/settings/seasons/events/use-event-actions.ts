"use client";

import { toast } from "@heroui/react";
import { useMutation } from "convex/react";
import { useState } from "react";
import { fromActionResult } from "@/lib/action-result";
import { loadTeams } from "@/lib/actions/frc-events";
import { getErrorMessage } from "@/lib/get-error-message";
import { api } from "../../../../../convex/_generated/api";
import type { Doc } from "../../../../../convex/_generated/dataModel";

type PendingAction = { eventId: string; action: "refresh" | "random" } | null;

/** Refresh teams and generate a random pick, with one shared pending state. */
export function useEventActions(seasonYear: number | null) {
  const [pending, setPending] = useState<PendingAction>(null);
  const refreshTeams = useMutation(api.events.refreshTeams);
  const generateRandomPick = useMutation(api.picks.submitRandom);

  async function runRefreshTeams(event: Doc<"events">) {
    if (seasonYear === null) return;
    setPending({ eventId: event._id, action: "refresh" });
    try {
      const teams = await fromActionResult(
        loadTeams({ year: seasonYear, eventCode: event.eventCode }),
      );
      const result = await refreshTeams({ eventId: event._id, teams });
      toast.success("Teams refreshed", {
        description: `${result.savedTeamCount} teams saved for ${event.displayName}.`,
      });
    } catch (error) {
      toast.danger("Teams not refreshed", {
        description: getErrorMessage(error),
      });
    } finally {
      setPending(null);
    }
  }

  async function runRandomPick(event: Doc<"events">) {
    setPending({ eventId: event._id, action: "random" });
    try {
      await generateRandomPick({ eventCode: event.eventCode, replaceExisting: false });
      toast.success("Random pick saved", {
        description: `Your picks for ${event.displayName} are saved.`,
      });
    } catch (error) {
      toast.danger("Random pick not saved", {
        description: getErrorMessage(error),
      });
    } finally {
      setPending(null);
    }
  }

  return {
    isPending: (eventId: string) => pending?.eventId === eventId,
    refreshTeams: runRefreshTeams,
    randomPick: runRandomPick,
  };
}
