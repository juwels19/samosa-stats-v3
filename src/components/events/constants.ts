import { z } from "zod";
import type { Doc, Id } from "../../../convex/_generated/dataModel";

export const EVENT_STATUS_LABELS: Record<Doc<"events">["status"], string> = {
  UPCOMING: "Upcoming",
  SUBMISSIONS_OPEN: "Submissions open",
  SUBMISSIONS_CLOSED: "Submissions closed",
  ONGOING: "Ongoing",
  COMPLETE: "Complete",
};

export const EVENT_STATUS_CHIP_COLORS: Record<
  Doc<"events">["status"],
  "default" | "accent" | "success" | "warning" | "danger"
> = {
  UPCOMING: "default",
  SUBMISSIONS_OPEN: "accent",
  SUBMISSIONS_CLOSED: "danger",
  ONGOING: "warning",
  COMPLETE: "success",
};

export type LoadedFrcEvent = {
  eventCode: string;
  name: string;
  startDate: string;
  endDate: string;
  teams: {
    name: string;
    number: number;
  }[];
};

export const createEventDetailsSchema = z.object({
  eventCode: z
    .string()
    .trim()
    .min(2, "Enter an event code.")
    .regex(/^[a-zA-Z0-9]+$/, "Use only letters and numbers."),
  displayName: z
    .string()
    .trim()
    .min(1, "Enter a display name.")
    .max(80, "Display name must be 80 characters or fewer."),
  numberOfTeamPicks: z
    .string()
    .regex(/^[1-9]\d*$/, "Enter a positive whole number."),
  numberOfCategoryPicks: z
    .string()
    .regex(/^[1-9]\d*$/, "Enter a positive whole number."),
});

/** The pick counts, when they are set for many events at once. */
export const eventPickCountsSchema = createEventDetailsSchema.pick({
  numberOfTeamPicks: true,
  numberOfCategoryPicks: true,
});

export const editEventDetailsSchema = createEventDetailsSchema
  .omit({ eventCode: true })
  .extend({
    name: z.string().trim().min(1, "Enter the official name."),
    startDate: z.iso.date("Enter a start date."),
    endDate: z.iso.date("Enter an end date."),
  })
  .refine((data) => data.endDate >= data.startDate, {
    path: ["endDate"],
    message: "The end date must be on or after the start date.",
  });

export type CreateEventModalData = z.infer<typeof createEventDetailsSchema> & {
  loadedEvent: LoadedFrcEvent | null;
  selectedCategoryIds: Id<"categories">[];
  hasSubmittedDetails: boolean;
  hasSubmittedCategories: boolean;
};

export type EditEventModalData = z.infer<typeof editEventDetailsSchema> & {
  selectedCategoryIds: Id<"categories">[];
  hasSubmittedDetails: boolean;
  hasSubmittedCategories: boolean;
};

export const EVENT_MODAL_STEP_COUNT = 3;
export const EDIT_EVENT_MODAL_STEP_COUNT = 3;