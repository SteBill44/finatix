import { Link } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { useUserStreak, useSyncBadges } from "@/hooks/useGamification";
import { effectiveStreak, streakWeek } from "@/lib/studyActivity";
import { Flame, Trophy, ChevronRight } from "lucide-react";

const StreakWidget = () => {
  const { data: streak } = useUserStreak();

  useSyncBadges();

  // A streak only counts while the last study day was today or yesterday.
  const currentStreak = effectiveStreak(streak?.current_streak, streak?.last_activity_date);
  const longestStreak = streak?.longest_streak || 0;

  // This week, with exactly the days the streak covers marked.
  const week = streakWeek(streak?.current_streak, streak?.last_activity_date);

  return (
    <Card className="p-5 bg-gradient-to-br from-orange/10 via-orange/5 to-transparent border-orange/20">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-orange/20 flex items-center justify-center">
            <Flame className="w-5 h-5 text-orange" />
          </div>
          <div>
            <h3 className="font-bold text-foreground">Study Streak</h3>
            <p className="text-xs text-muted-foreground">Counts each day you open Achievements</p>
          </div>
        </div>
        <Link 
          to="/achievements"
          aria-label="View achievements and study streak"
          className="shrink-0 rounded text-muted-foreground hover:text-primary transition-colors"
        >
          <ChevronRight aria-hidden="true" className="w-5 h-5" />
        </Link>
      </div>

      {/* Streak Stats */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="bg-background/50 rounded-lg p-3 text-center">
          <p className="text-2xl font-bold text-orange">{currentStreak}</p>
          <p className="text-xs text-muted-foreground">Current</p>
        </div>
        <div className="bg-background/50 rounded-lg p-3 text-center">
          <div className="flex items-center justify-center gap-1">
            <Trophy className="w-4 h-4 text-yellow-500" />
            <p className="text-2xl font-bold text-foreground">{longestStreak}</p>
          </div>
          <p className="text-xs text-muted-foreground">Best</p>
        </div>
      </div>

      {/* Weekly Progress */}
      <div className="flex justify-between gap-1">
        {week.map((day) => (
          <div
            key={day.key}
            aria-label={`${day.key}${day.isStudied ? ", studied" : ""}${day.isToday ? ", today" : ""}`}
            className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-[10px] sm:text-xs font-medium ${
              day.isStudied
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-muted-foreground"
            } ${day.isToday ? "ring-2 ring-primary/40 ring-offset-1 ring-offset-background" : ""}`}
          >
            {day.label}
          </div>
        ))}
      </div>
    </Card>
  );
};

export default StreakWidget;
