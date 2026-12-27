import type { ActionResult } from "@/lib/action-result";

export type WaitlistEntryAction = (formData: FormData) => Promise<ActionResult<void>>;
