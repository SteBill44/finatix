import { useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import Layout from "@/components/layout/Layout";
import SEOHead from "@/components/SEOHead";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Check, CreditCard, Shield, ArrowLeft } from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { funnel } from "@/lib/analytics";
import StripeEmbeddedCheckout from "@/components/StripeEmbeddedCheckout";
import PaymentTestModeBanner from "@/components/PaymentTestModeBanner";
import { isPaymentsConfigured } from "@/lib/stripe";
import { useSubscription } from "@/hooks/useSubscription";
import { MEMBERSHIP_MONTHLY, MEMBERSHIP_ANNUAL, POLICY, formatPrice } from "@/lib/catalogue";
import { useVerifiedPrice } from "@/hooks/useVerifiedPrice";
import { isPriceConfirmed, subscriptionTerms } from "@/lib/checkoutState";
import { BrandText } from "@/components/BrandName";

// Membership plans come straight from the shared catalogue so this page can
// never advertise a different price or billing period than the buyer is charged.
const PLANS = [
  {
    id: "monthly",
    name: MEMBERSHIP_MONTHLY.name,
    priceId: MEMBERSHIP_MONTHLY.priceId,
    price: MEMBERSHIP_MONTHLY.price,
    period: "month",
    badge: null as string | null,
    pricePerMonth: null as number | null,
    savings: null as string | null,
    features: MEMBERSHIP_MONTHLY.features.filter((f) => f.included).map((f) => f.text),
  },
  {
    id: "annual",
    name: MEMBERSHIP_ANNUAL.name,
    priceId: MEMBERSHIP_ANNUAL.priceId,
    price: MEMBERSHIP_ANNUAL.price,
    period: "year",
    badge: "Annual",
    pricePerMonth: 33,
    savings: "Save £189",
    features: MEMBERSHIP_ANNUAL.features.filter((f) => f.included).map((f) => f.text),
  },
  {
    id: "corporate",
    name: "Corporate",
    priceId: null as string | null,
    price: null as number | null,
    period: null as string | null,
    badge: "Custom",
    pricePerMonth: null as number | null,
    savings: null as string | null,
    features: [
      "Everything in Annual",
      "Bulk seat management",
      "Admin analytics dashboard",
      "Dedicated account manager",
      "Custom integrations",
      "Invoice billing",
    ],
  },
];

export default function Checkout() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const defaultPlan = searchParams.get("plan") || "annual";

  const [selectedPlan, setSelectedPlan] = useState(defaultPlan);
  const [showCheckout, setShowCheckout] = useState(false);
  const [guestEmail, setGuestEmail] = useState("");
  const { isActive, openBillingPortal, isOpeningPortal } = useSubscription();

  const plan = PLANS.find((p) => p.id === selectedPlan) || PLANS[1];
  const paymentsReady = isPaymentsConfigured();

  // The same server check the course checkout uses: a plan can only be paid
  // for once the server confirms its price and that it is approved for sale.
  const monthlyCheck = useVerifiedPrice(MEMBERSHIP_MONTHLY.priceId);
  const annualCheck = useVerifiedPrice(MEMBERSHIP_ANNUAL.priceId);
  const checkFor = (planId: string) =>
    planId === "monthly" ? monthlyCheck : planId === "annual" ? annualCheck : null;
  const planCheck = checkFor(plan.id);
  const checkingPrice = Boolean(planCheck?.isLoading);
  const recheckingPrice = Boolean(planCheck?.isFetching);
  const priceCheckFailed = Boolean(planCheck?.isError);
  const planUnavailable = planCheck?.data?.available === false;
  const priceConfirmed = isPriceConfirmed({
    available: planCheck?.data?.available,
    amount: planCheck?.data?.amount ?? null,
    checking: checkingPrice,
    rechecking: recheckingPrice,
    failed: priceCheckFailed,
  });
  const guestEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail.trim());

  const startCheckout = () => {
    if (!priceConfirmed) return;
    funnel.enroll({ item_name: plan.name, value: plan.price ?? undefined, currency: "GBP" });
    setShowCheckout(true);
  };

  return (
    <Layout>
      <SEOHead title="Checkout" noIndex />
      <div className="pt-24 lg:pt-28 pb-12">
        <div className="container mx-auto px-4 max-w-5xl">
          <div className="mb-6">
            <Button asChild variant="ghost" size="sm" className="mb-4"><Link to="/pricing">
                <ArrowLeft className="w-4 h-4 mr-1.5" />
                Back to pricing
              </Link></Button>
            <h1 className="text-2xl font-bold">Choose your membership</h1>
            <p className="text-muted-foreground text-sm mt-1">
              Membership includes every course while it is active. Cancel any time - you keep access
              until the end of the period you've paid for.
            </p>
          </div>

          {isActive && (
            <Card className="mb-8">
              <CardHeader>
                <CardTitle className="text-base">You already have an active membership</CardTitle>
                <CardDescription>
                  Manage your billing, payment card or cancellation any time.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button onClick={() => openBillingPortal()} disabled={isOpeningPortal}>
                  {isOpeningPortal ? "Opening..." : "Manage membership"}
                </Button>
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
            {PLANS.map((p) => (
              <Card
                key={p.id}
                className={`cursor-pointer transition-all ${
                  selectedPlan === p.id
                    ? "border-primary ring-2 ring-primary/20"
                    : "hover:border-primary/50"
                }`}
                onClick={() => {
                  setSelectedPlan(p.id);
                  setShowCheckout(false);
                }}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">{p.name}</CardTitle>
                    {p.badge && (
                      <Badge variant={p.badge === "Annual" ? "default" : "secondary"} className="text-xs">
                        {p.badge}
                      </Badge>
                    )}
                  </div>
                  {checkFor(p.id)?.data?.available === false && (
                    <p className="mt-2 text-xs font-medium text-muted-foreground">Not available to buy right now</p>
                  )}
                  <div className="mt-2">
                    {p.price ? (
                      <div>
                        <span className="text-3xl font-bold">£{p.price}</span>
                        <span className="text-muted-foreground text-sm">/{p.period}</span>
                        {p.pricePerMonth && (
                          <p className="text-xs text-green-600 dark:text-green-400 mt-0.5">
                            £{p.pricePerMonth}/month · {p.savings}
                          </p>
                        )}
                      </div>
                    ) : (
                      <span className="text-xl font-bold text-muted-foreground">Contact Us</span>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-1.5">
                    {p.features.map((f, i) => (
                      <li key={i} className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Check className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                        <BrandText text={f} />
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
            {/* Payment */}
            <div className="lg:col-span-3">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <CreditCard className="w-4 h-4" />
                    {plan.priceId ? "Payment" : "Talk to us"}
                  </CardTitle>
                  <CardDescription>
                    {plan.priceId
                      ? `Pay securely for the ${plan.name} plan.`
                      : "Tell us about your team and we'll put together a quote."}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {!plan.priceId ? (
                    <Button asChild className="w-full">
                      <Link to="/contact">Contact us about Corporate</Link>
                    </Button>
                  ) : !paymentsReady ? (
                    <p className="text-sm text-muted-foreground">
                      Payments aren't available right now. Please try again later.
                    </p>
                  ) : priceCheckFailed ? (
                    <div role="alert" className="space-y-3">
                      <p className="text-sm text-muted-foreground">
                        We couldn't confirm that the {plan.name} plan is available, so payment is paused. Nothing has
                        been charged.
                      </p>
                      <Button variant="outline" onClick={() => planCheck?.refetch()} disabled={recheckingPrice}>
                        {recheckingPrice ? "Checking..." : "Try again"}
                      </Button>
                    </div>
                  ) : planUnavailable ? (
                    <div role="status" className="space-y-3">
                      <p className="border-l-2 border-primary bg-secondary px-3 py-2 text-sm text-foreground">
                        The {plan.name} plan isn't available to buy right now, so payment is switched off. Nothing has
                        been charged.
                      </p>
                      <Button className="w-full" disabled>
                        Continue to payment
                      </Button>
                      <p className="text-xs text-muted-foreground">
                        Questions about membership? <Link to="/contact" className="font-medium text-primary underline underline-offset-2">Contact us</Link>.
                      </p>
                    </div>
                  ) : showCheckout && priceConfirmed ? (
                    <div className="space-y-3">
                      <PaymentTestModeBanner />
                      <StripeEmbeddedCheckout
                        priceId={plan.priceId}
                        customerEmail={user?.email ?? guestEmail.trim()}
                        returnUrl={`${window.location.origin}/checkout/return?session_id={CHECKOUT_SESSION_ID}`}
                      />
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {!user && (
                        <>
                          <div className="space-y-1.5">
                            <label htmlFor="guest-email" className="text-sm font-medium">
                              Email address
                            </label>
                            <input
                              id="guest-email"
                              type="email"
                              required
                              value={guestEmail}
                              onChange={(e) => setGuestEmail(e.target.value)}
                              placeholder="you@example.com"
                              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                            />
                          </div>
                          <p className="text-xs text-muted-foreground">
                            No account needed - you can set one up right after paying.
                            When you create that account, you can choose whether Finatix
                            may send marketing emails. That choice is optional.
                          </p>
                        </>
                      )}
                      <Button
                        className="w-full"
                        onClick={startCheckout}
                        disabled={!priceConfirmed || (!user && !guestEmailValid)}
                      >
                        {checkingPrice || recheckingPrice ? "Checking availability..." : "Continue to payment"}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Order summary */}
            <div className="lg:col-span-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Order Summary</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium">{plan.name} Plan</span>
                    {plan.price ? (
                      <span className="font-semibold">{formatPrice(plan.price)}/{plan.period}</span>
                    ) : (
                      <span className="text-sm text-muted-foreground">Custom pricing</span>
                    )}
                  </div>
                  {plan.price && (
                    <p className="text-xs text-muted-foreground">
                      {priceConfirmed
                        ? `This is a membership. ${formatPrice(plan.price)} is taken today and then automatically every ${plan.period} until you cancel. Cancel any time and keep access until the end of the period you've paid for. ${POLICY.refundText}.`
                        : planUnavailable
                        ? subscriptionTerms(formatPrice(plan.price), plan.period ?? "month", false)
                        : `Nothing is charged until you continue to payment. ${formatPrice(plan.price)} would then be taken, and automatically every ${plan.period} until you cancel.`}
                    </p>
                  )}
                  <Separator />
                  <div className="space-y-2">
                    {plan.features.slice(0, 4).map((f, i) => (
                      <div key={i} className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Check className="w-3.5 h-3.5 text-green-500 flex-shrink-0" />
                        <BrandText text={f} />
                      </div>
                    ))}
                  </div>
                  <Separator />
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Shield className="w-3.5 h-3.5 text-primary" />
                    Secure checkout. The price shown is the final price.
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
