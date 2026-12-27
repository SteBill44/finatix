/**
 * Every public page search engines should index, with the title and
 * description its page sets at runtime. One list feeds three things:
 *   - the static per-route <head> written at build time (no browser needed)
 *   - the full browser prerender, when a headless browser is available
 *   - a test that keeps public/sitemap.xml in step with it
 * Add a new public page here and to public/sitemap.xml.
 */
export const SITE_URL = 'https://finatix.io';
export const SITE_NAME = 'Finatix';

const PAGES = [
  // The homepage keeps the title and description already in index.html.
  { path: '/' },
  { path: '/why-cima', title: 'About the CIMA qualification', description: 'Understand the CIMA qualification, its sixteen exams across four levels, practical experience requirements and official fees.' },
  { path: '/cima-journey', title: 'Where to start with CIMA: the four levels explained', description: 'Which CIMA level to begin at, the exams in each of the four levels from Certificate to Strategic, and the award you earn at each stage.' },
  { path: '/courses', title: 'CIMA Exam Catalogue', description: 'Browse Finatix CIMA courses across Certificate, Operational, Management and Strategic levels, including case studies. See what each course contains today before you enrol.' },
  { path: '/pricing', title: 'Pricing and access', description: 'Finatix prices for single CIMA courses, level bundles and full access. Certificate courses are free; prices include VAT and exclude CIMA exam fees.' },
  { path: '/about', title: 'About Finatix', description: 'Finatix is an independent digital CIMA learning platform, bringing all sixteen exams and your study progress into one place.' },
  { path: '/contact', title: 'Contact Us', description: 'Get in touch with the Finatix team for help with your CIMA training, technical support or course inquiries.' },
  { path: '/verify', title: 'Verify a certificate', description: 'Check a Finatix course certificate by entering its certificate number.' },
  { path: '/privacy', title: 'Privacy Policy', description: 'How Finatix collects, uses and protects your personal data when you use our CIMA training platform.' },
  { path: '/cookies', title: 'Cookie Policy', description: 'Details on the cookies and similar technologies Finatix uses, and how you can manage your preferences.' },
  { path: '/help', title: 'Help Centre', description: 'Answers to common questions about Finatix CIMA courses, accounts, billing, and study tools.' },
  { path: '/terms', title: 'Terms of Service', description: 'The terms and conditions that govern your use of the Finatix CIMA training platform.' },
];

// code, course slug, course title, course description, paper focus (src/lib/papers.ts)
const EXAMS = [
  ['BA1', 'ba1-business-economics', 'BA1 – Fundamentals of Business Economics', 'Introduction to business economics concepts and principles.', 'Economics for business, markets, the financial system and macroeconomic context.'],
  ['BA2', 'ba2-management-accounting', 'BA2 – Fundamentals of Management Accounting', 'Core management accounting fundamentals and techniques.', 'Costing, budgeting and short-term decision making.'],
  ['BA3', 'ba3-financial-accounting', 'BA3 – Fundamentals of Financial Accounting', 'Essential financial accounting principles and practices.', 'Double entry, financial statements and basic control accounts.'],
  ['BA4', 'ba4-ethics-governance-law', 'BA4 – Fundamentals of Ethics, Corporate Governance and Business Law', 'Business ethics, corporate governance, and legal frameworks.', 'Ethics, corporate governance and business law.'],
  ['E1', 'e1-managing-finance', 'E1 – Managing Finance in a Digital World', 'Digital finance management strategies and technologies.', 'Managing the finance function in a digital world.'],
  ['P1', 'p1-management-accounting', 'P1 – Management Accounting', 'Advanced management accounting techniques for operational decisions.', 'Costing, budgeting and short-run decisions with risk.'],
  ['F1', 'f1-financial-reporting', 'F1 – Financial Reporting', 'Comprehensive financial reporting standards and practices.', 'Financial reporting, tax and managing cash.'],
  ['OCS', 'ocs-operational-case-study', 'Operational Case Study (OCS)', 'Integrated case study applying operational level knowledge.', 'Applying E1, P1 and F1 to a finance officer role in one integrated case.'],
  ['E2', 'e2-managing-performance', 'E2 – Managing Performance', 'Performance management strategies and implementation.', 'Managing projects, relationships and performance.'],
  ['P2', 'p2-advanced-management-accounting', 'P2 – Advanced Management Accounting', 'Advanced techniques in management accounting and decision-making.', 'Advanced costing, capital investment and control.'],
  ['F2', 'f2-advanced-financial-reporting', 'F2 – Advanced Financial Reporting', 'Complex financial reporting and group accounting.', 'Group accounts, complex reporting and analysis.'],
  ['MCS', 'mcs-management-case-study', 'Management Case Study (MCS)', 'Integrated case study applying management level knowledge.', 'Applying E2, P2 and F2 to a finance manager role in one integrated case.'],
  ['E3', 'e3-strategic-management', 'E3 – Strategic Management', 'Strategic management principles and business strategy.', 'Strategy formulation, change and digital strategy.'],
  ['P3', 'p3-risk-management', 'P3 – Risk Management', 'Enterprise risk management and internal controls.', 'Risk, internal control and cyber risk.'],
  ['F3', 'f3-financial-strategy', 'F3 – Financial Strategy', 'Financial strategy and treasury management.', 'Financial strategy, valuation and funding.'],
  ['SCS', 'scs-strategic-case-study', 'Strategic Case Study (SCS)', 'Integrated case study applying strategic level knowledge.', 'Applying E3, P3 and F3 to a senior finance role in one integrated case.'],
];

/** Same wording as the paper page sets, so both builds agree. */
export const paperTitle = (courseTitle) => `${courseTitle}: exam overview`;
export const paperDescription = (code, focus) =>
  `${code}: ${focus} Learning outcomes, sample content and access terms from Finatix.`;

export const ROUTE_META = [
  ...PAGES,
  ...EXAMS.map(([, slug, title, description]) => ({ path: `/courses/${slug}`, title, description })),
  ...EXAMS.map(([code, , title, , focus]) => ({
    path: `/papers/${code.toLowerCase()}`,
    title: paperTitle(title),
    description: paperDescription(code, focus),
  })),
];

export const ROUTES = ROUTE_META.map((r) => r.path);

const escapeHtml = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Returns the built app shell with this route's own title, description,
 * canonical URL and social tags. Needs no browser, so it works in any build
 * environment. Returns the tags it could not find so the caller can warn.
 */
export function applyRouteHead(shell, route) {
  const missing = [];
  let html = shell;
  const swap = (label, pattern, value) => {
    if (!pattern.test(html)) { missing.push(label); return; }
    html = html.replace(pattern, (_m, before, after) => `${before}${escapeHtml(value)}${after}`);
  };
  const url = `${SITE_URL}${route.path === '/' ? '/' : route.path}`;
  swap('canonical', /(<link rel="canonical" href=")[^"]*(")/, url);
  swap('og:url', /(<meta property="og:url" content=")[^"]*(")/, url);
  if (route.title) {
    const full = `${route.title} | ${SITE_NAME}`;
    swap('title', /(<title>)[^<]*(<\/title>)/, full);
    swap('og:title', /(<meta property="og:title" content=")[^"]*(")/, full);
    swap('twitter:title', /(<meta name="twitter:title" content=")[^"]*(")/, full);
  }
  if (route.description) {
    swap('description', /(<meta name="description" content=")[^"]*(")/, route.description);
    swap('og:description', /(<meta property="og:description" content=")[^"]*(")/, route.description);
    swap('twitter:description', /(<meta name="twitter:description" content=")[^"]*(")/, route.description);
  }
  return { html, missing };
}
