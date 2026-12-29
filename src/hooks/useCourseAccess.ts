import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/auth-context";
import { useEnrollments } from "@/hooks/useEnrollments";
import { useSubscription } from "@/hooks/useSubscription";
import { useIsAdmin } from "@/hooks/useUserRole";
import { getStripeEnvironment, isPaymentsConfigured } from "@/lib/stripe";
import {
  hasCourseAccess,
  hasCurrentCourseRight,
  type EnrollmentLike,
  type PurchaseLike,
} from "@/lib/courseAccess";

export const useCoursePurchases = () => {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["course-purchases", user?.id],
    queryFn: async (): Promise<PurchaseLike[]> => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("course_purchases")
        .select("course_id, price_id, status, refunded_at, disputed_at, environment")
        .eq("user_id", user.id);
      if (error) throw error;
      const environment = isPaymentsConfigured() ? getStripeEnvironment() : null;
      return ((data ?? []) as PurchaseLike[]).filter(
        (purchase) =>
          !environment ||
          purchase.environment === environment ||
          purchase.environment === "live",
      );
    },
    enabled: !!user,
  });
};

export const useCourseAccess = () => {
  const { user } = useAuth();
  const { isAdmin } = useIsAdmin();
  const { isActive: membershipActive, isLoading: membershipLoading } = useSubscription();
  const enrollmentsQuery = useEnrollments();
  const purchasesQuery = useCoursePurchases();

  const enrollmentByCourse = useMemo(() => {
    const map = new Map<string, EnrollmentLike>();
    for (const enrollment of enrollmentsQuery.data ?? []) {
      map.set(enrollment.course_id, enrollment);
    }
    return map;
  }, [enrollmentsQuery.data]);

  const purchases = purchasesQuery.data ?? [];

  const accessFor = (courseId: string | undefined, price?: number | null) => {
    if (!courseId) return false;
    return hasCourseAccess({
      courseId,
      isFreeCourse: price != null && Number(price) === 0,
      isAdmin,
      membershipActive,
      enrollment: enrollmentByCourse.get(courseId) ?? null,
      purchases,
    });
  };

  const rightFor = (courseId: string | undefined, price?: number | null) => {
    if (!courseId) return false;
    return hasCurrentCourseRight({
      courseId,
      isFreeCourse: price != null && Number(price) === 0,
      isAdmin,
      membershipActive,
      enrollment: enrollmentByCourse.get(courseId) ?? null,
      purchases,
    });
  };

  return {
    user,
    isAdmin,
    membershipActive,
    enrollmentByCourse,
    purchases,
    hasAccess: accessFor,
    hasCurrentRight: rightFor,
    isEnrolled: (courseId: string | undefined) => !!courseId && enrollmentByCourse.has(courseId),
    isLoading:
      !!user &&
      (enrollmentsQuery.isLoading || purchasesQuery.isLoading || membershipLoading),
  };
};
