import { useLocation } from "react-router-dom";
import Layout from "@/components/layout/Layout";
import { Skeleton } from "@/components/ui/skeleton";

/** Lesson and quiz screens have their own full-height shell without the site navigation. */
const isFocusRoute = (pathname: string) =>
  pathname.includes("/lesson/") || /^\/(quiz|exam|mock-exam)\//.test(pathname);

/** Placeholder with the lesson screen's own shape: lesson list on the left, content on the right. */
export const LessonShellSkeleton = () => (
  <div className="min-h-screen bg-background flex study-surface" role="status" aria-label="Loading lesson">
    <aside className="hidden lg:block w-[320px] shrink-0 border-r border-border bg-card p-5 space-y-4">
      <Skeleton className="h-7 w-28" />
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-2 w-full" />
      {Array.from({ length: 7 }).map((_, i) => (
        <Skeleton key={i} className="h-10 w-full" />
      ))}
    </aside>
    <div className="flex-1 min-w-0">
      <div className="h-16 border-b border-border px-5 lg:px-10 flex items-center">
        <Skeleton className="h-5 w-64 max-w-[60%]" />
      </div>
      <div className="p-5 lg:p-10 space-y-6">
        <Skeleton className="h-14 w-full max-w-3xl" />
        <Skeleton className="h-4 w-2/3 max-w-xl" />
        <Skeleton className="h-[50vh] w-full max-w-4xl" />
      </div>
    </div>
  </div>
);

/** Placeholder for the content area only; the page's navigation stays in place around it. */
export const ContentSkeleton = () => (
  <div className="container mx-auto px-5 md:px-8 py-10 lg:py-12" role="status" aria-label="Loading page">
    <Skeleton className="h-8 w-64 max-w-[70%] mb-3" />
    <Skeleton className="h-4 w-96 max-w-full mb-8" />
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 3 }).map((_, i) => (
        <Skeleton key={i} className="h-40 w-full rounded-xl" />
      ))}
    </div>
  </div>
);

/**
 * Shown while a page's code or the sign-in state is still loading. The site
 * navigation stays on screen and only the content area shows a placeholder,
 * so moving between pages never blanks the whole screen.
 */
const RouteLoader = () => {
  const { pathname } = useLocation();
  if (pathname.includes("/lesson/")) return <LessonShellSkeleton />;
  if (isFocusRoute(pathname)) {
    return (
      <div className="min-h-screen bg-secondary/40 study-surface" role="status" aria-label="Loading">
        <div className="h-16 border-b border-border bg-background px-5 md:px-8 flex items-center">
          <Skeleton className="h-5 w-56" />
        </div>
        <div className="container mx-auto px-5 md:px-8 py-10 max-w-3xl space-y-4">
          <Skeleton className="h-8 w-3/4" />
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      </div>
    );
  }
  return (
    <Layout>
      <ContentSkeleton />
    </Layout>
  );
};

export default RouteLoader;
