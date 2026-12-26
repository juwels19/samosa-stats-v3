import { Avatar } from "@heroui/react";

import { cn } from "@/lib/utils";

/** A player's image, or their initials. The name must be next to it, so it is hidden from screen readers. */
export default function PlayerAvatar({
  name,
  imageUrl,
  className,
}: {
  name: string;
  imageUrl: string | null;
  className?: string;
}) {
  return (
    <Avatar aria-hidden className={cn("shrink-0 rounded-full", className)}>
      {imageUrl ? <Avatar.Image src={imageUrl} alt="" /> : null}
      <Avatar.Fallback className="text-xs font-semibold">{getInitials(name)}</Avatar.Fallback>
    </Avatar>
  );
}

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}
