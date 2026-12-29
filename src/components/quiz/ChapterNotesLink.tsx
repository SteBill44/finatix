import { useState } from "react";
import { openResourceInNewTab } from "@/lib/storageUrl";
import type { ChapterNotes } from "@/lib/practiceSession";

/**
 * A link to a chapter's notes PDF. The file is private: each click asks
 * storage for a short-lived signed link, so it only opens for a student
 * who has access to the course.
 */
export default function ChapterNotesLink({ notes }: { notes: ChapterNotes }) {
  const [opening, setOpening] = useState(false);
  const [failed, setFailed] = useState(false);

  const open = async () => {
    if (opening) return;
    setOpening(true);
    setFailed(false);
    const opened = await openResourceInNewTab(notes.path);
    setFailed(!opened);
    setOpening(false);
  };

  return (
    <span className="min-w-0">
      <button
        type="button"
        onClick={open}
        aria-busy={opening}
        className="break-words text-left font-medium text-foreground underline underline-offset-4"
      >
        {notes.title}
        <span className="sr-only"> (PDF, opens in a new tab)</span>
      </button>
      {failed && (
        <span role="alert" className="mt-1 block text-destructive">
          The chapter notes could not be opened. Allow pop-ups for this site and try again.
        </span>
      )}
    </span>
  );
}
