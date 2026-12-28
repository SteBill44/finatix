import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/auth-context";
import { useBadges, useUserBadges, useUserStreak, useLeaderboard, useUpdateStreak, useSyncBadges } from "@/hooks/useGamification";
import Layout from "@/components/layout/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { Flame, Trophy, Award, Target, Lock, Crown, Medal, Star } from "lucide-react";
import { useEffect } from "react";
import BadgeIcon from "@/components/achievements/BadgeIcon";
import { EmptyState } from "@/components/EmptyState";
import { profileDisplayName } from "@/lib/profile";
import { effectiveStreak } from "@/lib/studyActivity";

const Achievements = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: allBadges, isLoading: badgesLoading } = useBadges();
  const { data: userBadges } = useUserBadges();
  const { data: streak } = useUserStreak();
  const { data: leaderboard } = useLeaderboard(10);
  const updateStreak = useUpdateStreak();
  // Unlock anything already earned from existing lessons, quizzes and streaks.
  useSyncBadges();

  // Update streak when user visits achievements page
  const userId = user?.id;
  useEffect(() => {
    if (userId) updateStreak.mutate();
    // Once per visit: the mutation object changes identity on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  if (!user) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-24 text-center">
          <Trophy className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
          <h1 className="text-2xl font-bold mb-2">Sign in to view achievements</h1>
          <p className="text-muted-foreground mb-6">Track your badges, streaks, and compete on the leaderboard</p>
          <button
            onClick={() => navigate("/auth")}
            className="px-6 py-3 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary-hover transition-colors"
          >
            Sign In
          </button>
        </div>
      </Layout>
    );
  }

  // Same rule as the dashboard: a streak only counts while it is still alive.
  const currentStreak = effectiveStreak(streak?.current_streak, streak?.last_activity_date);

  const earnedBadgeIds = userBadges?.map((ub) => ub.badge_id) || [];
  const categorizedBadges = allBadges?.reduce((acc, badge) => {
    if (!acc[badge.category]) acc[badge.category] = [];
    acc[badge.category].push(badge);
    return acc;
  }, {} as Record<string, typeof allBadges>) || {};

  const getRankIcon = (index: number) => {
    if (index === 0) return <Crown className="w-5 h-5 text-yellow-500" />;
    if (index === 1) return <Medal className="w-5 h-5 text-muted-foreground" />;
    if (index === 2) return <Medal className="w-5 h-5 text-amber-600" />;
    return <span className="w-5 h-5 flex items-center justify-center text-muted-foreground font-medium">{index + 1}</span>;
  };

  const getInitials = (name: string | null | undefined) => {
    if (!name) return "?";
    return name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);
  };

  return (
    <Layout>
      <div className="container mx-auto px-5 md:px-8 py-10 lg:py-12 overflow-hidden">
        {/* Header */}
        <div className="page-header">
          <h1>Achievements</h1>
          <p>Your study streak, the badges you have earned and the streak leaderboard.</p>
        </div>

        {/* Streak Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-full bg-orange-500/20 flex items-center justify-center">
                  <Flame className="w-7 h-7 text-orange-500" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Current Streak</p>
                  <p className="text-3xl font-bold">{currentStreak} {currentStreak === 1 ? "day" : "days"}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-full bg-primary/20 flex items-center justify-center">
                  <Target className="w-7 h-7 text-primary" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Longest Streak</p>
                  <p className="text-3xl font-bold">{streak?.longest_streak || 0} {(streak?.longest_streak || 0) === 1 ? "day" : "days"}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-full bg-accent/20 flex items-center justify-center">
                  <Award className="w-7 h-7 text-accent" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Badges Earned</p>
                  <p className="text-3xl font-bold">{userBadges?.length || 0} / {allBadges?.length || 0}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
          {/* Badges Section */}
          <div className="lg:col-span-2 space-y-6 min-w-0">
            <h2 className="text-2xl font-bold flex items-center gap-2">
              <Award className="w-6 h-6 text-primary" />
              Badges
            </h2>

            {badgesLoading ? (
              <div className="text-center py-12 text-muted-foreground">Loading badges...</div>
            ) : (
              Object.entries(categorizedBadges).map(([category, badges]) => (
                <Card key={category}>
                  <CardHeader>
                    <CardTitle className="text-lg capitalize">{category} Badges</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                      {badges?.map((badge) => {
                        const isEarned = earnedBadgeIds.includes(badge.id);
                        return (
                          <div
                            key={badge.id}
                            className={`relative p-4 rounded-xl border text-center transition-all ${
                              isEarned
                                ? "bg-primary/5 border-primary/30"
                                : "bg-muted/30 border-border"
                            }`}
                          >
                            {!isEarned && (
                              <div className="absolute top-2 right-2">
                                <Lock className="w-4 h-4 text-muted-foreground" />
                              </div>
                            )}
                            {/* Only the artwork is dimmed when locked, so the text stays readable. */}
                            <div className={`flex justify-center mb-2 ${isEarned ? "" : "opacity-50"}`}>
                              <BadgeIcon icon={badge.icon} isEarned={isEarned} size={48} />
                            </div>
                            <p className="font-medium text-sm">{badge.name}</p>
                            <p className="text-xs text-muted-foreground mt-1">{badge.description}</p>
                            {isEarned && (
                              <Badge variant="secondary" className="mt-2 text-xs">
                                <Star className="w-3 h-3 mr-1" />
                                Earned
                              </Badge>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>

          {/* Leaderboard Section */}
          <div className="min-w-0">
            <h2 className="text-2xl font-bold flex items-center gap-2 mb-6">
              <Trophy className="w-6 h-6 text-yellow-500" />
              Leaderboard
            </h2>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Top Streakers</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {leaderboard?.length === 0 ? (
                  <EmptyState
                    icon={Trophy}
                    title="No leaderboard data yet"
                    description="The leaderboard ranks students by their current study streak."
                    className="py-8"
                  />
                ) : (
                  leaderboard?.map((entry, index) => {
                    const profile = entry.profile;
                    const displayName = profileDisplayName(profile, "Anonymous");
                    const isCurrentUser = entry.user_id === user?.id;

                    return (
                      <div
                        key={entry.id}
                        className={`flex items-center gap-3 p-3 rounded-lg transition-colors ${
                          isCurrentUser ? "bg-primary/10 border border-primary/30" : "hover:bg-muted/50"
                        }`}
                      >
                        <div className="flex-shrink-0">{getRankIcon(index)}</div>
                        <Avatar className="w-9 h-9">
                          <AvatarFallback className="bg-secondary text-sm">
                            {getInitials(displayName)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm break-words">
                            {displayName}
                            {isCurrentUser && (
                              <>
                                {" "}
                                <span className="text-primary">(You)</span>
                              </>
                            )}
                          </p>
                          <div className="flex items-center gap-2 mt-1">
                            <Progress 
                              value={Math.min((entry.current_streak || 0) / 30 * 100, 100)} 
                              className="h-1.5 flex-1"
                            />
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <Flame className="w-3 h-3 text-orange-500" />
                              {entry.current_streak || 0}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>

            {/* Streak Tips */}
            <Card className="mt-6">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Flame className="w-5 h-5 text-orange-500" />
                  How your streak works
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <p>Your streak grows by one for each day in a row that you open this Achievements page.</p>
                <p>Miss a day and it starts again from 1.</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default Achievements;
