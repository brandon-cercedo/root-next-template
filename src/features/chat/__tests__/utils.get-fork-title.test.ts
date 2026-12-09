// @vitest-environment node
import { describe, expect, it } from "vitest";

import { TITLE_MAX_LENGTH } from "@/features/chat/schema/chat";
import { getForkTitle } from "@/features/chat/utils";

describe("getForkTitle", () => {
  it("should add the fork suffix", () => {
    expect(getForkTitle("Next.js basics")).toBe("Next.js basics (fork)");
  });

  it("should stay within the title limit without cutting a word", () => {
    const title = Array.from({ length: 12 }, () => "words").join(" ");

    const result = getForkTitle(title);

    expect(result.length).toBeLessThanOrEqual(TITLE_MAX_LENGTH);
    expect(result).toMatch(/^(words )+\(fork\)$/);
  });
});
