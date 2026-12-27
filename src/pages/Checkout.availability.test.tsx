import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Checkout from "./Checkout";

const priceState = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));

vi.mock("@/hooks/useVerifiedPrice", () => ({ useVerifiedPrice: () => priceState.current }));
vi.mock("@/contexts/auth-context", () => ({ useAuth: () => ({ user: { id: "u1", email: "student@example.com" } }) }));
vi.mock("@/hooks/useSubscription", () => ({
  useSubscription: () => ({ isActive: false, openBillingPortal: vi.fn(), isOpeningPortal: false }),
}));
vi.mock("@/lib/stripe", () => ({ isPaymentsConfigured: () => true }));
vi.mock("@/lib/analytics", () => ({ funnel: { enroll: vi.fn() } }));
vi.mock("@/components/layout/Layout", () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock("@/components/SEOHead", () => ({ default: () => null }));
vi.mock("@/components/StripeEmbeddedCheckout", () => ({ default: () => <div>payment form</div> }));
vi.mock("@/components/PaymentTestModeBanner", () => ({ default: () => null }));

const ready = { data: { available: true, amount: 399 }, isLoading: false, isFetching: false, isError: false, refetch: vi.fn() };

const renderCheckout = () =>
  render(
    <MemoryRouter initialEntries={["/checkout?plan=annual"]}>
      <Checkout />
    </MemoryRouter>,
  );

describe("membership checkout availability", () => {
  beforeEach(() => {
    priceState.current = ready;
  });

  it("lets a signed-in buyer continue when the plan is on sale", () => {
    renderCheckout();
    expect(screen.getByRole("button", { name: "Continue to payment" })).toBeEnabled();
  });

  it("says the plan is unavailable and blocks payment when it is not on sale", () => {
    priceState.current = { ...ready, data: { available: false, amount: 399 } };
    renderCheckout();
    expect(screen.getByText(/isn't available to buy right now, so payment is switched off/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue to payment" })).toBeDisabled();
    expect(screen.queryByText(/is taken today/)).not.toBeInTheDocument();
  });

  it("blocks payment while availability is still being checked", () => {
    priceState.current = { data: undefined, isLoading: true, isFetching: true, isError: false, refetch: vi.fn() };
    renderCheckout();
    expect(screen.getByRole("button", { name: "Checking availability..." })).toBeDisabled();
  });

  it("blocks payment when the availability check fails", () => {
    priceState.current = { data: undefined, isLoading: false, isFetching: false, isError: true, refetch: vi.fn() };
    renderCheckout();
    expect(screen.getByRole("alert")).toHaveTextContent("payment is paused");
    expect(screen.queryByRole("button", { name: "Continue to payment" })).not.toBeInTheDocument();
  });

  it("blocks payment when an earlier success is being re-checked", () => {
    priceState.current = { ...ready, isFetching: true };
    renderCheckout();
    expect(screen.getByRole("button", { name: "Checking availability..." })).toBeDisabled();
  });
});
