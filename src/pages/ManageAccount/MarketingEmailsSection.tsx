import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Mail, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { MARKETING_CONSENT_WORDING } from "@/lib/marketingConsent";
import { fetchMyMarketingConsent, recordMarketingConsent } from "@/lib/marketingConsentApi";
import { formatDate } from "@/lib/formatDate";

export function MarketingEmailsSection() {
  const { toast } = useToast();
  const [optedIn, setOptedIn] = useState(false);
  const [decidedAt, setDecidedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const state = await fetchMyMarketingConsent();
        if (cancelled) return;
        setOptedIn(state.opted_in);
        setDecidedAt(state.decided_at);
      } catch {
        if (!cancelled) {
          toast({
            title: "Could not load marketing preference",
            description: "Refresh the page and try again.",
            variant: "destructive",
          });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [toast]);

  const handleChange = async (checked: boolean) => {
    const previous = optedIn;
    setOptedIn(checked);
    setSaving(true);
    try {
      const state = await recordMarketingConsent(checked, "account_settings");
      setOptedIn(state.opted_in);
      setDecidedAt(state.decided_at);
      toast({
        title: checked ? "Marketing emails on" : "Marketing emails off",
        description: checked
          ? "Finatix will email you about courses, offers and study tips."
          : "You will still get account, purchase and study emails.",
      });
    } catch {
      setOptedIn(previous);
      toast({
        title: "Could not update marketing preference",
        description: "Please try again.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Mail className="w-5 h-5" />
          Marketing emails
          {(loading || saving) && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
        </CardTitle>
        <CardDescription>
          Choose whether Finatix may email you about courses, offers and study tips. Account and
          purchase emails are sent either way.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <Label htmlFor="marketing-emails-setting">{MARKETING_CONSENT_WORDING}</Label>
            {decidedAt && (
              <p className="text-sm text-muted-foreground">Last updated {formatDate(decidedAt)}</p>
            )}
          </div>
          <Switch
            id="marketing-emails-setting"
            checked={optedIn}
            disabled={loading || saving}
            onCheckedChange={(checked) => void handleChange(checked)}
          />
        </div>
      </CardContent>
    </Card>
  );
}
