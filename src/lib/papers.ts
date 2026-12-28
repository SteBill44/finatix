/**
 * The real CIMA papers Finatix publishes, keyed by the course slug that
 * already exists in the database. Nothing is listed here that isn't a real
 * course - the paper landing page loads its outcomes and sample content live
 * from the course record, so there are no duplicated per-paper pages.
 */

export type CimaLevel = "certificate" | "operational" | "management" | "strategic";

export interface Paper {
  /** Paper code as CIMA writes it, e.g. "P1", "OCS". */
  code: string;
  /** URL segment used by /papers/:code (lowercased code). */
  slugCode: string;
  /** Course slug in the database. */
  courseSlug: string;
  level: CimaLevel;
  /** Objective test papers vs case study. */
  kind: "objective-test" | "case-study";
  /** Short, factual description of the CIMA syllabus areas for this paper. */
  focus: string;
}

/**
 * CIMA exam lengths published by AICPA & CIMA:
 * Certificate objective tests 2 hours; professional objective tests 90 minutes;
 * case studies 3 hours.
 */
export function examLengthLabel(paper: Paper): string {
  if (paper.kind === "case-study") return "3 hours";
  if (paper.level === "certificate") return "2 hours";
  return "90 mins";
}

export function examFormatLabel(paper: Paper): string {
  const kind = paper.kind === "case-study" ? "Case study" : "Objective test";
  return `${kind} · ${examLengthLabel(paper)}`;
}

export const PAPERS: Paper[] = [
  { code: "BA1", slugCode: "ba1", courseSlug: "ba1-business-economics", level: "certificate", kind: "objective-test", focus: "Macroeconomic and institutional context, markets and organisations, business information, and the financial system." },
  { code: "BA2", slugCode: "ba2", courseSlug: "ba2-management-accounting", level: "certificate", kind: "objective-test", focus: "The role of management accounting, costing, planning and control, and short-term decision making." },
  { code: "BA3", slugCode: "ba3", courseSlug: "ba3-financial-accounting", level: "certificate", kind: "objective-test", focus: "Accounting principles, recording transactions, single-entity accounts, and analysis of financial statements." },
  { code: "BA4", slugCode: "ba4", courseSlug: "ba4-ethics-governance-law", level: "certificate", kind: "objective-test", focus: "Business ethics, corporate governance and controls, contract and employment law, and company administration." },

  { code: "E1", slugCode: "e1", courseSlug: "e1-managing-finance", level: "operational", kind: "objective-test", focus: "Role of the finance function, technology, data, finance structure, and how finance works with the organisation." },
  { code: "P1", slugCode: "p1", courseSlug: "p1-management-accounting", level: "operational", kind: "objective-test", focus: "Cost accounting, budgeting and budgetary control, short-term commercial decisions, and risk and uncertainty." },
  { code: "F1", slugCode: "f1", courseSlug: "f1-financial-reporting", level: "operational", kind: "objective-test", focus: "Regulatory environment, financial statements, principles of taxation, and managing cash and working capital." },
  { code: "OCS", slugCode: "ocs", courseSlug: "ocs-operational-case-study", level: "operational", kind: "case-study", focus: "A three-hour case applying E1, P1 and F1 in a finance officer role, using pre-seen material issued before the exam." },

  { code: "E2", slugCode: "e2", courseSlug: "e2-managing-performance", level: "management", kind: "objective-test", focus: "Business models and value creation, managing people performance, and managing projects." },
  { code: "P2", slugCode: "p2", courseSlug: "p2-advanced-management-accounting", level: "management", kind: "objective-test", focus: "Managing the costs of creating value, capital investment decisions, organisational performance, and risk and control." },
  { code: "F2", slugCode: "f2", courseSlug: "f2-advanced-financial-reporting", level: "management", kind: "objective-test", focus: "Financing capital projects, reporting standards, group accounts, integrated reporting, and statement analysis." },
  { code: "MCS", slugCode: "mcs", courseSlug: "mcs-management-case-study", level: "management", kind: "case-study", focus: "A three-hour case applying E2, P2 and F2 in a finance manager role, using pre-seen material issued before the exam." },

  { code: "E3", slugCode: "e3", courseSlug: "e3-strategic-management", level: "strategic", kind: "objective-test", focus: "The strategy process, the organisational ecosystem, strategic options and choices, strategic control, and digital strategy." },
  { code: "P3", slugCode: "p3", courseSlug: "p3-risk-management", level: "strategic", kind: "objective-test", focus: "Enterprise risk, strategic risk, internal controls, and cyber risks." },
  { code: "F3", slugCode: "f3", courseSlug: "f3-financial-strategy", level: "strategic", kind: "objective-test", focus: "Financial policy decisions, sources of long-term funds, financial risks, and business valuation." },
  { code: "SCS", slugCode: "scs", courseSlug: "scs-strategic-case-study", level: "strategic", kind: "case-study", focus: "A three-hour case applying E3, P3 and F3 in a senior finance role, using pre-seen material issued before the exam." },
];

export const LEVEL_LABELS: Record<CimaLevel, string> = {
  certificate: "Certificate level",
  operational: "Operational level",
  management: "Management level",
  strategic: "Strategic level",
};

export const LEVEL_ORDER: CimaLevel[] = [
  "certificate",
  "operational",
  "management",
  "strategic",
];

export const paperBySlugCode = (slugCode?: string) =>
  PAPERS.find((p) => p.slugCode === slugCode?.toLowerCase());

export const paperByCourseSlug = (courseSlug?: string) =>
  PAPERS.find((p) => p.courseSlug === courseSlug);

export const papersByLevel = (level: CimaLevel) =>
  PAPERS.filter((p) => p.level === level);

export const caseStudyPapers = () => PAPERS.filter((p) => p.kind === "case-study");

/** The free Certificate-level sample everyone can open without paying. */
export const FREE_SAMPLE_COURSE_SLUG = "ba1-business-economics";
