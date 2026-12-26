import { Description, Label, Switch } from "@heroui/react";

import type { CategoryVersion } from "./use-category-versions";

/** Asks if a category change also applies to the events in progress. Hidden when there are none. */
export default function ApplyToEventsSwitch({
  events,
  isSelected,
  onChange,
}: {
  events: CategoryVersion["events"];
  isSelected: boolean;
  onChange: (isSelected: boolean) => void;
}) {
  if (events.length === 0) return null;
  const names = new Intl.ListFormat("en-CA").format(events.map((event) => event.displayName));

  return (
    <Switch isSelected={isSelected} onChange={onChange}>
      <Switch.Content>
        <Switch.Control>
          <Switch.Thumb />
        </Switch.Control>
        <Label>Also change events in progress</Label>
      </Switch.Content>
      <Description>
        {isSelected ? `${names} will use this change.` : `${names} will keep the version from before this change.`}
      </Description>
    </Switch>
  );
}
