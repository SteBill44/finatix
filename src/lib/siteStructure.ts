/** Shared public site map: the navbar and footer read the same groups so they never drift apart. */
export interface SiteLink { name: string; path: string; description?: string }

export const RESOURCE_LINKS: SiteLink[] = [
  { name: "Where to start", path: "/cima-journey", description: "The four levels and which one to begin at" },
  { name: "About the CIMA qualification", path: "/why-cima", description: "What it is, what it requires and where it leads" },
  { name: "What a course includes", path: "/#platform", description: "Lessons, marked practice, flashcards and saved progress" },
  { name: "Help centre", path: "/help", description: "Answers on accounts, access and billing" },
  { name: "Verify a certificate", path: "/verify", description: "Check a Finatix course certificate" },
];

export const LEVEL_SUMMARIES: Record<string, string> = {
  certificate: "The entry route for anyone new to accounting and business. Four objective tests, free on Finatix with an account.",
  operational: "Turning plans into short-term action. Three objective tests, then the Operational Case Study.",
  management: "Translating strategy into medium-term plans. Three objective tests, then the Management Case Study.",
  strategic: "Long-term decisions and direction. Three objective tests, then the Strategic Case Study.",
};

export const FOOTER_COLUMNS: { title: string; links: SiteLink[] }[] = [
  {
    title: "Learn",
    links: [
      { name: "All CIMA exams", path: "/courses" },
      { name: "Pricing", path: "/pricing" },
      { name: "Your dashboard", path: "/dashboard" },
      { name: "Your certificates", path: "/certificates" },
    ],
  },
  {
    title: "CIMA levels",
    links: [
      { name: "Certificate", path: "/courses?level=certificate" },
      { name: "Operational", path: "/courses?level=operational" },
      { name: "Management", path: "/courses?level=management" },
      { name: "Strategic", path: "/courses?level=strategic" },
    ],
  },
  { title: "Resources", links: RESOURCE_LINKS.map(({ name, path }) => ({ name, path })) },
  {
    title: "Finatix",
    links: [
      { name: "About", path: "/about" },
      { name: "Contact", path: "/contact" },
    ],
  },
  {
    title: "Legal",
    links: [
      { name: "Privacy policy", path: "/privacy" },
      { name: "Terms of service", path: "/terms" },
      { name: "Cookie policy", path: "/cookies" },
    ],
  },
];
