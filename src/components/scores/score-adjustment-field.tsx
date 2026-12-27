"use client";

import { Button, Input, Label, Spinner, TextField, toast } from "@heroui/react";
import { useMutation } from "convex/react";
import { useState } from "react";

import { getErrorMessage } from "@/lib/get-error-message";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";

const MAX_ADJUSTMENT = 1000;

/** An admin's change to one submission's event score. 0 or empty removes it. */
export default function ScoreAdjustmentField({
  pickId,
  amount,
}: {
  pickId: Id<"picks">;
  /** The saved adjustment. 0 when there is none. */
  amount: number;
}) {
  const setScoreAdjustment = useMutation(api.results.setScoreAdjustment);
  const [value, setValue] = useState(amount === 0 ? "" : String(amount));
  const [isPending, setIsPending] = useState(false);

  const trimmed = value.trim();
  const next = trimmed === "" ? 0 : Number(trimmed);
  const isValid =
    trimmed === "" || (/^-?\d+$/.test(trimmed) && Math.abs(next) <= MAX_ADJUSTMENT);

  const save = async () => {
    setIsPending(true);
    try {
      await setScoreAdjustment({ pickId, amount: next });
      toast.success(next === 0 ? "Adjustment removed" : "Adjustment saved");
    } catch (error) {
      toast.danger("Adjustment not saved", {
        description: getErrorMessage(error),
      });
    } finally {
      setIsPending(false);
    }
  };

  return (
    <div className="flex items-end gap-2">
      <TextField value={value} onChange={setValue} isInvalid={!isValid} className="w-36">
        <Label>Adjustment</Label>
        <Input inputMode="numeric" placeholder="0" className="tabular-nums" />
      </TextField>
      <Button
        variant="secondary"
        isPending={isPending}
        isDisabled={!isValid || next === amount}
        onPress={() => void save()}
      >
        {({ isPending: pending }) => (
          <>
            {pending ? <Spinner color="current" size="sm" /> : null}
            {pending ? "Saving" : "Save"}
          </>
        )}
      </Button>
    </div>
  );
}
