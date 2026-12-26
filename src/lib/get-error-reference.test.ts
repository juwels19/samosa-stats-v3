import { describe, expect, it } from "vitest";

import { getErrorReference } from "./get-error-reference";

describe("getErrorReference", () => {
  it("reads the digest of a server error", () => {
    expect(getErrorReference(Object.assign(new Error("hidden"), { digest: "123" }))).toBe("123");
  });

  it("reads the request id of a Convex error", () => {
    expect(
      getErrorReference(new Error("[CONVEX Q(events:list)] [Request ID: 3f0ab9] Server Error")),
    ).toBe("3f0ab9");
  });

  it("gives null for other values", () => {
    expect(getErrorReference(new Error("x"))).toBeNull();
    expect(getErrorReference("x")).toBeNull();
  });
});
