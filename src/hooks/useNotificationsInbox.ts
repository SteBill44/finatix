import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/auth-context";

export interface Notification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  message: string;
  data: Record<string, unknown> | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

/** Unread badge poll. The full list is loaded only when a notifications view is open. */
export const NOTIFICATION_UNREAD_POLL_MS = 2 * 60 * 1000;

/** Inbox poll while the student is actually looking at the list. */
export const NOTIFICATION_INBOX_POLL_MS = 2 * 60 * 1000;

export const useNotificationsInbox = (options?: {
  enabled?: boolean;
  refetchInterval?: number | false;
}) => {
  const { user } = useAuth();
  const enabled = !!user && (options?.enabled ?? true);
  const refetchInterval = options?.refetchInterval ?? false;

  return useQuery({
    queryKey: ["notifications_inbox", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(50);

      if (error) return [] as Notification[];
      return (data || []) as Notification[];
    },
    enabled,
    staleTime: 0,
    refetchInterval,
    refetchOnWindowFocus: refetchInterval !== false,
  });
};

export const useUnreadNotificationCount = () => {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["notifications_unread_count", user?.id],
    queryFn: async () => {
      const { count, error } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user!.id)
        .eq("is_read", false);

      if (error) return 0;
      return count || 0;
    },
    enabled: !!user,
    staleTime: 60 * 1000,
    refetchInterval: NOTIFICATION_UNREAD_POLL_MS,
    refetchOnWindowFocus: true,
  });
};

export const useMarkNotificationRead = () => {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (notificationId: string) => {
      const { error } = await supabase
        .from("notifications")
        .update({ is_read: true, read_at: new Date().toISOString() })
        .eq("id", notificationId)
        .eq("user_id", user!.id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications_inbox"] });
      queryClient.invalidateQueries({ queryKey: ["notifications_unread_count"] });
    },
  });
};

export const useMarkAllNotificationsRead = () => {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("notifications")
        .update({ is_read: true, read_at: new Date().toISOString() })
        .eq("user_id", user!.id)
        .eq("is_read", false);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications_inbox"] });
      queryClient.invalidateQueries({ queryKey: ["notifications_unread_count"] });
    },
  });
};
