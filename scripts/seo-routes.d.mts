export interface RouteMeta {
  path: string;
  title?: string;
  description?: string;
}
export const SITE_URL: string;
export const SITE_NAME: string;
export const ROUTE_META: RouteMeta[];
export const ROUTES: string[];
export function paperTitle(courseTitle: string): string;
export function paperDescription(code: string, focus: string): string;
export function applyRouteHead(shell: string, route: RouteMeta): { html: string; missing: string[] };
