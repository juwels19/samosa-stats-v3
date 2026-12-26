"use client";

import { Button, buttonVariants } from "@heroui/react";
import { TriangleAlertIcon } from "lucide-react";
import { useEffect } from "react";

import { getErrorReference } from "@/lib/get-error-reference";
import { ROUTES } from "@/lib/routes";
import PageMessage from "./page-message";

/** What a page shows when it fails to render. */
export default function ErrorMessage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const reference = getErrorReference(error);

  return (
    <PageMessage
      icon={<TriangleAlertIcon aria-hidden />}
      title="Something went wrong"
      description="This page did not load. Try again. If it still fails, tell an admin."
      detail={reference ? `Reference for the admin: ${reference}` : undefined}
      actions={
        <>
          <Button size="lg" onPress={() => retry()}>
            Try again
          </Button>
          {/* A full page load, so a broken app state does not stay. */}
          <a href={ROUTES.HOME} className={buttonVariants({ size: "lg", variant: "secondary" })}>
            Go home
          </a>
        </>
      }
    />
  );
}
