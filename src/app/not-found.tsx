import { buttonVariants } from "@heroui/react";
import { CompassIcon } from "lucide-react";
import Link from "next/link";

import PageMessage from "@/components/common/page-message";
import { ROUTES } from "@/lib/routes";

export const metadata = {
  title: "Page Not Found",
};

/** Unknown addresses, and pages the user has no access to. Home sends signed-in users to the dashboard. */
export default function NotFound() {
  return (
    <PageMessage
      icon={<CompassIcon aria-hidden />}
      title="Page not found"
      description="The link is wrong, the page was removed, or you do not have access to it."
      actions={
        <Link href={ROUTES.HOME} className={buttonVariants({ size: "lg" })}>
          Go home
        </Link>
      }
    />
  );
}
