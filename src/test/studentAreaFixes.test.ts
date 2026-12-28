import { describe, expect, it } from "vitest";
import { formatCardCount } from "@/lib/flashcardText";
import { parseStorageUrl } from "@/lib/storageUrl";

describe("flashcard card count", () => {
  it("uses the singular for exactly one card", () => {
    expect(formatCardCount(1)).toBe("1 card");
  });
  it("uses the plural otherwise", () => {
    expect(formatCardCount(0)).toBe("0 cards");
    expect(formatCardCount(25)).toBe("25 cards");
    expect(formatCardCount(null)).toBe("0 cards");
  });
});

describe("private lesson PDF address", () => {
  it("extracts the resources object path from a stored public address", () => {
    expect(
      parseStorageUrl(
        "https://x.supabase.co/storage/v1/object/public/resources/lesson-pdfs/ba1/ba1-chapter-01.pdf",
      ),
    ).toEqual({ bucket: "resources", path: "lesson-pdfs/ba1/ba1-chapter-01.pdf" });
  });
  it("ignores addresses outside storage", () => {
    expect(parseStorageUrl("https://finatix.io/lesson-pdfs/ba1/ba1-chapter-01.pdf")).toBeNull();
  });
});
