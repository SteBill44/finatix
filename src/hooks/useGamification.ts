import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { from, tracked } from "@/lib/api/client";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { localDateKey } from "@/lib/studyActivity";
import { useEffect } from "react";

export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: string;
  requirement_type: string;
  requirement_value: number;
  created_at: string;
}

export interface UserBadge {
  id: string;
  user_id: string;
  badge_id: string;
  earned_at: string;
  badges?: Badge;
}

export interface UserStreak {
  id: string;
  user_id: string;
  current_streak: number;
  longest_streak: number;
  last_activity_date: string | null;
  updated_at: string;
}

export const useBadges = () => {
  return useQuery({
    queryKey: ["badges"],
    queryFn: async () => {
      const result = await tracked("gamification:badges", () =>
        from("badges").select("*").order("category").order("requirement_value")
      );
      if (result.error) throw result.error;
      return result.data as Badge[];
    },
  });
};

export const useUserBadges = (userId?: string) => {
  const { user } = useAuth();
  const targetUserId = userId || user?.id;

  return useQuery({
    queryKey: ["user_badges", targetUserId],
    queryFn: async () => {
      const result = await tracked("gamification:userBadges", () =>
        from("user_badges")
          .select(`*, badges (*)`)
          .eq("user_id", targetUserId!)
          .order("earned_at", { ascending: false })
      );
      if (result.error) throw result.error;
      return result.data as UserBadge[];
    },
    enabled: !!targetUserId,
  });
};

export const useUserStreak = () => {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["user_streak", user?.id],
    queryFn: async () => {
      const { data, error } = await from("user_streaks")
        .select("*")
        .eq("user_id", user!.id)
        .single();
      if (error && error.code !== "PGRST116") throw error;
      return data as UserStreak | null;
    },
    enabled: !!user,
  });
};

export const useUpdateStreak = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      // The student's own calendar day, so the streak never jumps a day early or late.
      const today = localDateKey();
      
      const { data: existingStreak } = await from("user_streaks")
        .select("*")
        .eq("user_id", user!.id)
        .single();

      if (!existingStreak) {
        const { error } = await from("user_streaks").insert({
          user_id: user!.id,
          current_streak: 1,
          longest_streak: 1,
          last_activity_date: today,
        });
        if (error) throw error;
        return { newStreak: 1 };
      }

      const lastDate = existingStreak.last_activity_date;
      if (lastDate === today) {
        return { newStreak: existingStreak.current_streak };
      }

      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = localDateKey(yesterday);

      let newStreak = 1;
      if (lastDate === yesterdayStr) {
        newStreak = (existingStreak.current_streak ?? 0) + 1;
      }

      const longestStreak = Math.max(newStreak, existingStreak.longest_streak ?? 0);

      const { error } = await from("user_streaks")
        .update({
          current_streak: newStreak,
          longest_streak: longestStreak,
          last_activity_date: today,
        })
        .eq("user_id", user!.id);

      if (error) throw error;
      return { newStreak, longestStreak };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user_streak"] });
    },
  });
};

export interface LeaderboardEntry {
  id: string;
  user_id: string;
  current_streak: number | null;
  longest_streak: number | null;
  profile?: {
    full_name: string | null;
    first_name: string | null;
    last_name?: string | null;
    avatar_url: string | null;
  } | null;
}

export const useLeaderboard = (limit = 10) => {
  return useQuery({
    queryKey: ["leaderboard", limit],
    queryFn: async (): Promise<LeaderboardEntry[]> => {
      const { data: streaks, error: streaksError } = await from("user_streaks")
        .select("*")
        .order("current_streak", { ascending: false })
        .limit(limit);
      
      if (streaksError) throw streaksError;
      if (!streaks || streaks.length === 0) return [];

      const userIds = streaks.map(s => s.user_id);
      const { data: profiles, error: profilesError } = await from("profiles")
        .select("user_id, full_name, first_name, last_name, avatar_url")
        .in("user_id", userIds);
      
      if (profilesError) throw profilesError;

      const profileMap = new Map(profiles?.map(p => [p.user_id, p]) || []);
      
      return streaks.map(streak => ({
        id: streak.id,
        user_id: streak.user_id,
        current_streak: streak.current_streak,
        longest_streak: streak.longest_streak,
        profile: profileMap.get(streak.user_id) || null,
      }));
    },
  });
};

export const useAwardBadge = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (badgeId: string) => {
      const result = await tracked("gamification:awardBadge", () =>
        from("user_badges")
          .insert({ user_id: user!.id, badge_id: badgeId })
          .select()
          .single()
      );
      if (result.error && result.error.code !== "23505") throw result.error;
      return result.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user_badges"] });
    },
  });
};

/**
 * Checks the signed-in student's existing progress against every badge and
 * unlocks the ones already earned. The check runs on the server from their
 * real records, so badges cannot be left locked behind progress made earlier.
 */
export const useSyncBadges = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    void supabase.rpc("evaluate_my_badges").then(({ data, error }) => {
      if (cancelled) return;
      if (error) {
        console.error("Badge check failed", { code: error.code, message: error.message });
        return;
      }
      if ((data ?? 0) > 0) queryClient.invalidateQueries({ queryKey: ["user_badges"] });
    });
    return () => {
      cancelled = true;
    };
  }, [userId, queryClient]);
};
