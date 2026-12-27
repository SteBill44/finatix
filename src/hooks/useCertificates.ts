import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { from, tracked } from "@/lib/api/client";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/integrations/supabase/client";

export interface Certificate {
  id: string;
  user_id: string;
  course_id: string;
  certificate_number: string;
  issued_at: string;
  pdf_url: string | null;
  created_at: string;
}

export const useCertificates = () => {
  const { user } = useAuth();
  
  return useQuery({
    queryKey: ["certificates", user?.id],
    queryFn: async () => {
      const result = await tracked("certificates:list", () =>
        from("certificates")
          .select(`*, courses (id, title, slug, image_url)`)
          .eq("user_id", user!.id)
          .order("issued_at", { ascending: false })
      );
      if (result.error) throw result.error;
      return result.data;
    },
    enabled: !!user,
  });
};

export const useGenerateCertificate = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (courseId: string) => {
      const { data, error } = await supabase.functions.invoke("generate-certificate", {
        body: { courseId },
      });
      if (error) throw error;
      if (data.error) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["certificates"] });
    },
  });
};
