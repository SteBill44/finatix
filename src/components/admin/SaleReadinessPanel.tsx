import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/auth-context";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useCourseContentStatus } from "@/hooks/useCourseContentStatus";
import { saleGaps } from "@/components/admin/saleGaps";

const SaleReadinessPanel = () => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: status, isLoading, isError, refetch } = useCourseContentStatus();
  const { data: courses } = useQuery({
    queryKey: ["admin-course-titles"],
    queryFn: async () => {
      const { data, error } = await supabase.from("courses").select("id, title, slug, price").order("slug");
      if (error) throw error;
      return data;
    },
  });

  const setApproval = async (courseId: string, approved: boolean) => {
    const { error } = await supabase.from("course_editorial_approvals").upsert({
      course_id: courseId,
      approved,
      approved_by: approved ? user?.id ?? null : null,
      approved_at: approved ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    });
    if (error) {
      toast.error("Couldn't save the approval. Please try again.");
      return;
    }
    toast.success(approved ? "Marked as editorially approved" : "Approval removed");
    qc.invalidateQueries({ queryKey: ["course-content-status"] });
  };

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>Sale readiness</CardTitle>
        <CardDescription>
          A paid course can go on sale only with editorial approval AND these internal, provisional launch checks: every
          lesson has written notes (1,500+ characters) or a real video, 100+ practice questions and one mock with 20+
          questions. These numbers are not CIMA requirements, not realistic full mock sizes and not proof of academic
          quality - passing them does not make a course "complete". Approve only after academic review. Case study
          courses (OCS/MCS/SCS) stay closed until a case-specific policy exists. Free courses stay open to enrol.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading && <p className="text-sm text-muted-foreground">Loading counts...</p>}
        {isError && (
          <div className="flex items-center gap-3">
            <p className="text-sm text-destructive">Couldn't load content counts.</p>
            <Button size="sm" variant="outline" onClick={() => refetch()}>Try again</Button>
          </div>
        )}
        {status && courses && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Course</TableHead>
                <TableHead className="text-right">Outlines</TableHead>
                <TableHead className="text-right">Taught</TableHead>
                <TableHead className="text-right">Written</TableHead>
                <TableHead className="text-right">Videos</TableHead>
                <TableHead className="text-right">Questions</TableHead>
                <TableHead className="text-right">Downloads</TableHead>
                <TableHead className="text-right">Mocks ready</TableHead>
                <TableHead>What's missing</TableHead>
                <TableHead>Approved</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {courses.map((c) => {
                const s = status.get(c.id);
                if (!s) return null;
                const gaps = saleGaps(s);
                return (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.title}</TableCell>
                    <TableCell className="text-right">{s.lesson_records}</TableCell>
                    <TableCell className="text-right">{s.taught_lessons}</TableCell>
                    <TableCell className="text-right">{s.substantive_lessons}</TableCell>
                    <TableCell className="text-right">{s.videos}</TableCell>
                    <TableCell className="text-right">{s.questions}</TableCell>
                    <TableCell className="text-right">
                      {s.downloads}
                      {s.placeholder_downloads > 0 && (
                        <span className="text-muted-foreground"> (+{s.placeholder_downloads} placeholder)</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">{s.usable_mocks}/{s.mock_exams}</TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-xs">
                      {gaps.length ? gaps.join("; ") : "Nothing"}
                    </TableCell>
                    <TableCell>
                      <Switch
                        aria-label={`Editorial approval for ${c.title}`}
                        checked={s.editorially_approved}
                        onCheckedChange={(v) => setApproval(c.id, v)}
                      />
                    </TableCell>
                    <TableCell>
                      {s.is_free ? (
                        <Badge variant="secondary">Free</Badge>
                      ) : s.is_case_study ? (
                        <Badge variant="outline">Closed - policy pending</Badge>
                      ) : s.on_sale ? (
                        <Badge>On sale</Badge>
                      ) : (
                        <Badge variant="outline">Not on sale</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
};

export default SaleReadinessPanel;
