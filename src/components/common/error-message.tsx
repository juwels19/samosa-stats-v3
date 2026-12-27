"use client";

import { Button, buttonVariants } from "@heroui/react";
import { TriangleAlertIcon } from "lucide-react";
import { useEffect } from "react";

import { getUserErrorMessage } from "@/lib/get-error-message";
import { getErrorReference } from "@/lib/get-error-reference";
import { ROUTES } from "@/lib/routes";
import PageMessage from "./page-message";

/** What a page shows when it fails to render. */
export default function ErrorMessage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const message = getUserErrorMessage(error);
  const reference = message === null ? getErrorReference(error) : null;

  return (
    <PageMessage
      icon={<TriangleAlertIcon aria-hidden />}
      title={message === null ? "Something went wrong" : "This page did not load"}
      description={message ?? "This page did not load. Try again. If it still fails, tell an admin."}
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
