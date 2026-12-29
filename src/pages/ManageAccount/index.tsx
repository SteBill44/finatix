import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { CreditCard, Loader2, Save, Shield } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { profileDisplayName } from "@/lib/profile";
import { useAccountData } from "./useAccountData";
import { AvatarSection } from "./AvatarSection";
import { ProfileSection } from "./ProfileSection";
import { NotificationsSection } from "./NotificationsSection";
import { MarketingEmailsSection } from "./MarketingEmailsSection";
import { DangerZone } from "./DangerZone";
import { TwoFactorSection } from "./TwoFactorSection";

const ManageAccount = () => {
  const { user, loading: authLoading, signOut } = useAuth();
  const navigate = useNavigate();
  const { profile, setProfile, notifications, setNotifications, loading } = useAccountData();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/auth");
    }
  }, [user, authLoading, navigate]);

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .upsert(
        {
          user_id: user.id,
          // Kept in step with first and last name whenever the student saves.
          full_name: profileDisplayName(profile) || null,
          first_name: profile.first_name,
          last_name: profile.last_name,
          cima_id: profile.cima_id,
        },
        { onConflict: "user_id" }
      );
    setSaving(false);

    if (error) {
      toast.error("Failed to update profile. Please try again.");
    } else {
      toast.success("Changes saved");
    }
  };

  if (authLoading || loading || !user) {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container mx-auto px-5 md:px-8 py-10 lg:py-12">
        <div className="max-w-3xl mx-auto">
          <div className="mb-8">
            <h1 className="text-foreground">Your account</h1>
            <p className="text-muted-foreground mt-1">
              Your profile, sign-in security and notification settings.
            </p>
          </div>

          <AvatarSection user={user} profile={profile} setProfile={setProfile} />
          <ProfileSection email={user.email} profile={profile} setProfile={setProfile} />

          {/* Account Security */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="w-5 h-5" />
                Account Security
              </CardTitle>
              <CardDescription>Manage your account security settings</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-4">
                To change your password, please use the password reset feature on the login page.
              </p>
              <Button variant="outline" onClick={() => navigate("/auth?mode=reset")} className="mb-4">
                Reset Password
              </Button>
              <TwoFactorSection />
            </CardContent>
          </Card>

          <NotificationsSection
            userId={user.id}
            notifications={notifications}
            setNotifications={setNotifications}
          />

          <MarketingEmailsSection />

          {/* Subscription */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="w-5 h-5" />
                Subscription
              </CardTitle>
              <CardDescription>Manage your subscription and billing</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="p-4 bg-muted/50 rounded-lg border border-border">
                <p className="text-sm text-muted-foreground">
                  You currently have no active subscriptions.
                </p>
                <Button variant="outline" className="mt-4" onClick={() => navigate("/pricing")}>
                  View Plans
                </Button>
              </div>
            </CardContent>
          </Card>

          <Separator className="my-6" />

          {/* Save Button */}
          <div className="flex justify-end mb-8">
            <Button onClick={handleSave} disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 mr-2" />
                  Save Changes
                </>
              )}
            </Button>
          </div>

          <DangerZone signOut={signOut} />
        </div>
      </div>
    </Layout>
  );
};

export default ManageAccount;
