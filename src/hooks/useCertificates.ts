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
  holder_name?: string | null;
  course_title?: string | null;
  template_version?: string | null;
  passed_final_exam?: boolean | null;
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

async function certificateErrorMessage(error: unknown): Promise<string | null> {
  const context = (error as { context?: unknown } | null)?.context;
  if (!(context instanceof Response)) return null;
  try {
    const body = await context.clone().json();
    return typeof body?.error === "string" ? body.error : null;
  } catch {
    return null;
  }
}

export const useGenerateCertificate = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (courseId: string) => {
      const { data, error } = await supabase.functions.invoke("generate-certificate", {
        body: { courseId },
      });
      if (error) {
        throw new Error((await certificateErrorMessage(error)) || error.message || "Could not generate certificate");
      }
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["certificates"] });
      queryClient.invalidateQueries({ queryKey: ["user-certificates"] });
      queryClient.invalidateQueries({ queryKey: ["certificate-status"] });
    },
  });
};
