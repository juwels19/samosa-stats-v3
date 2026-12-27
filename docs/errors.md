# Errors

In production, Convex and Next.js hide the text of an error that the server throws. The browser gets only "Server Error" and a reference. Text that a user must read needs a different path.

## On the server

| Case | Throw | The user sees |
| --- | --- | --- |
| The user can act on it, for example "Submissions are closed." | `ConvexError` with a string | The string |
| A fault in the app or its data | `Error` | "Something went wrong. Try again." and a reference |

- Write the string for the person who reads it: say what is wrong and what to do.
- Do not put secrets or the data of other players in a `ConvexError`.
- `ConvexError` comes from `convex/values`. Code in `src/lib/fetch` uses it too, because Convex and Next.js share that code.

## In server actions

Next.js hides every error that an action throws, and also a `ConvexError`. Wrap the action in `toActionResult`, and read it in the browser with `fromActionResult`. See `src/lib/action-result.ts`.

## In the browser

- Show an error with `getErrorMessage(error)` from `src/lib/get-error-message.ts`. Do not show `error.message`: it holds the request details.
- A page that fails to load shows the same text through `src/app/error.tsx`.

## Find a fault

Search the Convex logs or the Vercel logs for the reference.
