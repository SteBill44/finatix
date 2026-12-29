import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import SignupForm from "./SignupForm";
import { MARKETING_CONSENT_WORDING } from "@/lib/marketingConsent";

vi.mock("@/contexts/auth-context", () => ({
  useAuth: () => ({ signUp: vi.fn() }),
}));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { getSession: vi.fn(), getUser: vi.fn() }, rpc: vi.fn() },
}));
vi.mock("@/lib/analytics", () => ({ funnel: { signupStarted: vi.fn(), signupCompleted: vi.fn() } }));
vi.mock("@/integrations/lovable", () => ({ lovable: { auth: { signInWithOAuth: vi.fn() } } }));

describe("signup marketing consent", () => {
  it("shows an unticked optional checkbox that names Finatix", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <SignupForm onLogin={() => undefined} />
      </MemoryRouter>,
    );

    const checkbox = screen.getByRole("checkbox", { name: MARKETING_CONSENT_WORDING });
    expect(checkbox).not.toBeChecked();
    expect(screen.getByText(/not required to create an account/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create Account" })).toBeEnabled();

    await user.click(checkbox);
    expect(checkbox).toBeChecked();
  });

  it("does not make marketing consent a condition of submitting the form", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <SignupForm onLogin={() => undefined} />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: "Create Account" }));
    expect(screen.getAllByText(/this field is required/i).length).toBeGreaterThan(0);
    expect(screen.getByRole("checkbox", { name: MARKETING_CONSENT_WORDING })).not.toBeChecked();
  });
});
