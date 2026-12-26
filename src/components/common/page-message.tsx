import type { ReactNode } from "react";

/** A full-page message, for the error and "not found" pages. */
export default function PageMessage({
  icon,
  title,
  description,
  detail,
  actions,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  /** Small text below the actions, for example an error reference. */
  detail?: ReactNode;
  actions: ReactNode;
}) {
  return (
    <div className="mx-auto flex min-h-[70dvh] w-full max-w-md flex-col items-center justify-center gap-6 px-4 py-10 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-default text-foreground [&_svg]:size-7">
        {icon}
      </div>
      <div className="flex flex-col gap-2 text-balance">
        <h1 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        <p className="text-muted">{description}</p>
      </div>
      <div className="grid w-full gap-2 *:w-full sm:flex sm:w-auto sm:*:w-auto">{actions}</div>
      {detail ? <p className="text-xs break-all text-muted">{detail}</p> : null}
    </div>
  );
}
