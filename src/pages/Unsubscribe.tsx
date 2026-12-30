import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Layout from "@/components/layout/Layout";
import SEOHead from "@/components/SEOHead";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";

type Status = "working" | "done" | "already" | "invalid" | "error";

const Unsubscribe = () => {
  const [params] = useSearchParams();
  const token = params.get("token")?.trim() ?? "";
  const [status, setStatus] = useState<Status>(token ? "working" : "invalid");

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase.functions.invoke("unsubscribe-marketing", {
        body: { token },
      });
      if (cancelled) return;
      if (error) {
        setStatus("error");
        return;
      }
      const result = (data ?? {}) as { success?: boolean; already_unsubscribed?: boolean };
      if (!result.success) {
        setStatus("invalid");
        return;
      }
      setStatus(result.already_unsubscribed ? "already" : "done");
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const copy: Record<Status, { title: string; body: string }> = {
    working: {
      title: "Unsubscribing…",
      body: "Please wait while we update your marketing email preference.",
    },
    done: {
      title: "You are unsubscribed",
      body: "Finatix will no longer send you marketing emails. Account, purchase and study emails are unchanged.",
    },
    already: {
      title: "You are already unsubscribed",
      body: "This address is not on the Finatix marketing list. Account, purchase and study emails are unchanged.",
    },
    invalid: {
      title: "This unsubscribe link is not valid",
      body: "The link may be incomplete or out of date. You can also turn marketing emails off in your account settings.",
    },
    error: {
      title: "We could not unsubscribe you",
      body: "Please try the link again, or turn marketing emails off in your account settings.",
    },
  };

  const { title, body } = copy[status];

  return (
    <Layout>
      <SEOHead title="Unsubscribe" description="Stop Finatix marketing emails." noIndex />
      <section className="py-20">
        <div className="container mx-auto px-4 max-w-xl">
          <Card className="p-8 text-center space-y-4">
            <h1 className="text-2xl font-bold text-foreground">{title}</h1>
            <p className="text-muted-foreground break-words">{body}</p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button asChild>
                <Link to="/account">Account settings</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/">Back to Finatix</Link>
              </Button>
            </div>
          </Card>
        </div>
      </section>
    </Layout>
  );
};

export default Unsubscribe;
