"use client";

import { Button, Dropdown, Label } from "@heroui/react";
import { ArrowRightLeftIcon, EllipsisIcon, PencilIcon, RefreshCwIcon, ShuffleIcon, Trash2Icon } from "lucide-react";
import type { Doc } from "../../../../../convex/_generated/dataModel";
import { canEditEvent } from "../../../../../convex/lib/events/status_rules";

export default function EventRowMenu({
  event,
  isPending,
  onEdit,
  onChangeStatus,
  onRefreshTeams,
  onRandomPick,
  onDelete,
}: {
  event: Doc<"events">;
  isPending: boolean;
  onEdit: () => void;
  onChangeStatus: () => void;
  onRefreshTeams: () => void;
  onRandomPick: () => void;
  onDelete: () => void;
}) {
  const disabledKeys = [
    ...(canEditEvent(event.status) ? [] : ["edit"]),
    // A mock event has its own status controls on the Testing page.
    ...(event.mock === undefined ? [] : ["status"]),
    ...(event.status === "UPCOMING" || event.status === "SUBMISSIONS_OPEN" ? [] : ["refresh"]),
  ];

  return (
    <Dropdown>
      <Button
        isIconOnly
        variant="ghost"
        className="size-11"
        aria-label={`Actions for ${event.displayName}`}
        isPending={isPending}
      >
        <EllipsisIcon className="size-5" />
      </Button>
      <Dropdown.Popover placement="bottom end" className="min-w-44">
        <Dropdown.Menu
          aria-label={`Actions for ${event.displayName}`}
          disabledKeys={disabledKeys}
          onAction={(key) => {
            if (key === "edit") onEdit();
            if (key === "status") onChangeStatus();
            if (key === "refresh") onRefreshTeams();
            if (key === "random") onRandomPick();
            if (key === "delete") onDelete();
          }}
        >
          <Dropdown.Item id="edit" textValue="Edit">
            <PencilIcon className="size-4 shrink-0 text-muted" aria-hidden />
            <Label>Edit</Label>
          </Dropdown.Item>
          <Dropdown.Item id="status" textValue="Change status">
            <ArrowRightLeftIcon className="size-4 shrink-0 text-muted" aria-hidden />
            <Label>Change status</Label>
          </Dropdown.Item>
          <Dropdown.Item id="refresh" textValue="Refresh teams">
            <RefreshCwIcon className="size-4 shrink-0 text-muted" aria-hidden />
            <Label>Refresh teams</Label>
          </Dropdown.Item>
          <Dropdown.Item id="random" textValue="Random pick">
            <ShuffleIcon className="size-4 shrink-0 text-muted" aria-hidden />
            <Label>Random pick</Label>
          </Dropdown.Item>
          <Dropdown.Item id="delete" textValue="Delete" variant="danger">
            <Trash2Icon className="size-4 shrink-0" aria-hidden />
            <Label>Delete</Label>
          </Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}
