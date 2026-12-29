import { Card } from "@/components/ui/card";
import { Trophy, ClipboardList, GraduationCap, Award } from "lucide-react";
import { AssessmentGroup } from "./AssessmentGroup";
import type { AssessmentItem } from "./helpers";
import { getScoreColor } from "./helpers";

interface Props {
  practiceQuizzes: AssessmentItem[];
  mockExams: AssessmentItem[];
  finalExams: AssessmentItem[];
  onLaunch: (item: AssessmentItem) => void;
}

export const AssessmentsPanel = ({
  practiceQuizzes,
  mockExams,
  finalExams,
  onLaunch,
}: Props) => {
  const total = practiceQuizzes.length + mockExams.length + finalExams.length;
  if (total === 0) return null;

  return (
    <Card id="mock-exams" className="p-5">
      <div className="flex items-center gap-2 mb-4 text-xs font-medium text-foreground">
        <Trophy className="w-3.5 h-3.5 text-primary" />
        Assessments
      </div>

      <div className="space-y-2">
        {practiceQuizzes.length > 0 && (
          <AssessmentGroup
            label="Practice Quizzes"
            icon={<ClipboardList className="w-3 h-3" />}
            items={practiceQuizzes}
            passMark={practiceQuizzes[0]?.passMark}
            onLaunch={(item) => onLaunch(item as AssessmentItem)}
            getScoreColor={getScoreColor}
          />
        )}

        {mockExams.length > 0 && (
          <AssessmentGroup
            label="Mock Exams"
            icon={<GraduationCap className="w-3 h-3" />}
            items={mockExams}
            passMark={mockExams[0]?.passMark}
            onLaunch={(item) => onLaunch(item as AssessmentItem)}
            getScoreColor={getScoreColor}
          />
        )}

        {finalExams.length > 0 && (
          <AssessmentGroup
            label="Final Exam"
            icon={<Award className="w-3 h-3" />}
            items={finalExams}
            passMark={finalExams[0]?.passMark}
            onLaunch={(item) => onLaunch(item as AssessmentItem)}
            getScoreColor={getScoreColor}
            highlight
            defaultOpen={false}
          />
        )}
      </div>

      {mockExams.length > 0 && (
        <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
          Mock exam pass marks follow CIMA's pass standard, applied in proportion to your raw score. They are an
          approximation, not CIMA scaled scores.
        </p>
      )}
    </Card>
  );
};
