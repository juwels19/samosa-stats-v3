import { ConvexError } from "convex/values";
import { describe, expect, it } from "vitest";

import { getErrorMessage, getUserErrorMessage } from "./get-error-message";

/** The Convex client puts the request details in the message, and the server's text in `data`. */
function convexClientError(text: string) {
  const error = new ConvexError<string>(
    `[CONVEX M(picks:submit)] [Request ID: 3f0ab9] Server Error\nUncaught ConvexError: ${text}\n  Called by client`,
  );
  error.data = text;
  return error;
}

describe("getErrorMessage", () => {
  it("gives only the server's text for a user error", () => {
    expect(getErrorMessage(convexClientError("Submissions are closed."))).toBe(
      "Submissions are closed.",
    );
  });

  it("hides the text of a fault and gives its reference", () => {
    const fault = new Error("[CONVEX M(picks:submit)] [Request ID: 3f0ab9] Server Error");
    expect(getUserErrorMessage(fault)).toBeNull();
    expect(getErrorMessage(fault)).toBe(
      "Something went wrong. Try again. Reference for the admin: 3f0ab9",
    );
  });

  it("gives general text for other values", () => {
    expect(getErrorMessage(new TypeError("x is undefined"))).toBe("Something went wrong. Try again.");
    expect(getErrorMessage(undefined)).toBe("Something went wrong. Try again.");
    expect(getErrorMessage(new ConvexError({ code: 1 }))).toBe("Something went wrong. Try again.");
  });
});
