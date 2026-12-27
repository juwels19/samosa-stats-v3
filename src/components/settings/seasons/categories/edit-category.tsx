"use client";

import {
  Button,
  Description,
  FieldError,
  Input,
  Label,
  Modal,
  Spinner,
  TextArea,
  TextField,
  toast,
} from "@heroui/react";
import { useMutation } from "convex/react";
import { PencilIcon } from "lucide-react";
import { useState } from "react";

import { DIALOG_FOOTER_CLASS } from "@/components/common/dialog-footer";
import { getErrorMessage } from "@/lib/get-error-message";
import { api } from "../../../../../convex/_generated/api";
import type { Doc } from "../../../../../convex/_generated/dataModel";
import ApplyToEventsSwitch from "./apply-to-events-switch";
import CategoryVersionHistory from "./category-version-history";
import { createCategoryFormSchema } from "./constants";
import { useCategoryVersions } from "./use-category-versions";

const editCategorySchema = createCategoryFormSchema.omit({ isGlobal: true });

/** Edits a category's text and scoring description, as a new version. */
export default function EditCategory({ category }: { category: Doc<"categories"> }) {
  const updateCategory = useMutation(api.categories.update);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(category.text);
  const [scoringDescription, setScoringDescription] = useState(category.scoringDescription);
  const [applyToEvents, setApplyToEvents] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const { versions, eventsInProgress } = useCategoryVersions(category._id, open);

  const parsed = editCategorySchema.safeParse({ text, scoringDescription });
  const errors = parsed.success ? {} : parsed.error.flatten().fieldErrors;
  const isChanged =
    text.trim() !== category.text || scoringDescription.trim() !== category.scoringDescription.trim();

  function handleOpenChange(next: boolean) {
    if (isSaving) return;
    setOpen(next);
    if (next) {
      setText(category.text);
      setScoringDescription(category.scoringDescription);
      setApplyToEvents(false);
    }
  }

  async function save() {
    setIsSaving(true);
    try {
      await updateCategory({
        categoryId: category._id,
        text,
        scoringDescription,
        applyToEventsInProgress: applyToEvents,
      });
      toast.success("Category saved", { description: text.trim() });
      setOpen(false);
    } catch (error) {
      toast.danger("Category not saved", {
        description: getErrorMessage(error),
      });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <>
      <Button
        size="sm"
        variant="tertiary"
        aria-label={`Edit ${category.text}`}
        onPress={() => handleOpenChange(true)}
      >
        <PencilIcon className="size-4" aria-hidden />
        Edit
      </Button>

      <Modal.Backdrop isOpen={open} onOpenChange={handleOpenChange} isDismissable={!isSaving}>
        <Modal.Container placement="auto" scroll="inside">
          <Modal.Dialog className="sm:max-w-lg">
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>Edit category</Modal.Heading>
              <p className="text-sm text-muted">
                Upcoming events use the change. Events with final results keep the version they have.
              </p>
            </Modal.Header>
            <Modal.Body className="flex flex-col gap-5 pt-2">
              <TextField fullWidth value={text} onChange={setText} isInvalid={Boolean(errors.text)}>
                <Label>Category text</Label>
                <Input autoComplete="off" />
                <FieldError>{errors.text?.[0]}</FieldError>
              </TextField>
              <TextField
                fullWidth
                value={scoringDescription}
                onChange={setScoringDescription}
                isInvalid={Boolean(errors.scoringDescription)}
              >
                <Label>Scoring description (optional)</Label>
                <TextArea rows={4} placeholder="Explain how this category is won." />
                <Description>To change how winners are found, use Scoring.</Description>
                <FieldError>{errors.scoringDescription?.[0]}</FieldError>
              </TextField>
              <ApplyToEventsSwitch
                events={eventsInProgress}
                isSelected={applyToEvents}
                onChange={setApplyToEvents}
              />
              <CategoryVersionHistory categoryId={category._id} versions={versions ?? []} />
            </Modal.Body>
            <Modal.Footer className={DIALOG_FOOTER_CLASS}>
              <Button size="lg" variant="secondary" isDisabled={isSaving} onPress={() => handleOpenChange(false)}>
                Cancel
              </Button>
              <Button
                size="lg"
                // The versions show which events the change can affect.
                isDisabled={!parsed.success || !isChanged || versions === undefined}
                isPending={isSaving}
                onPress={() => void save()}
              >
                {({ isPending }) => (
                  <>
                    {isPending ? <Spinner color="current" size="sm" /> : null}
                    {isPending ? "Saving" : "Save"}
                  </>
                )}
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </>
  );
}
