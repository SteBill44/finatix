/**
 * Display rules for syllabus mastery: labels, colour bands and practice links.
 * Unpractised areas stay distinct from a genuine zero score.
 */
import { STRENGTH_THRESHOLD } from "@/lib/practiceStats";

export const WEAK_THRESHOLD = 50;

export type MasteryBand = "strong" | "developing" | "weak" | "unpractised";

export interface MasteryBandStyle {
  band: MasteryBand;
  label: string;
  textClass: string;
  barClass: string;
  rowClass: string;
}

export function masteryBand(score: number, attempted: number): MasteryBand {
  if (!(attempted > 0)) return "unpractised";
  if (score >= STRENGTH_THRESHOLD) return "strong";
  if (score >= WEAK_THRESHOLD) return "developing";
  return "weak";
}

export function masteryBandStyle(score: number, attempted: number): MasteryBandStyle {
  const band = masteryBand(score, attempted);
  switch (band) {
    case "strong":
      return {
        band,
        label: "Strong",
        textClass: "text-success",
        barClass: "bg-success",
        rowClass: "",
      };
    case "developing":
      return {
        band,
        label: "Developing",
        textClass: "text-warning",
        barClass: "bg-warning",
        rowClass: "",
      };
    case "weak":
      return {
        band,
        label: "Needs Work",
        textClass: "text-destructive",
        barClass: "bg-destructive",
        rowClass: "bg-destructive/10",
      };
    default:
      return {
        band: "unpractised",
        label: "Not practised yet",
        textClass: "text-muted-foreground",
        barClass: "bg-muted-foreground/40",
        rowClass: "",
      };
  }
}

export function practicePath(courseSlug: string, areaIndex?: number): string {
  if (areaIndex === undefined) return `/practice/${courseSlug}`;
  return `/practice/${courseSlug}?area=${areaIndex}`;
}

export function parsePracticeAreaParam(value: string | null | undefined): number | undefined {
  if (value == null || value === "") return undefined;
  const index = Number.parseInt(value, 10);
  return Number.isInteger(index) && index >= 0 ? index : undefined;
}
