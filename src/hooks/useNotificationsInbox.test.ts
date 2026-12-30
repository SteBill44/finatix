import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import type { AuthContextType } from "@/contexts/auth-context";

const listCalls = vi.hoisted(() => ({ count: 0 }));
const unreadCalls = vi.hoisted(() => ({ count: 0 }));

vi.mock("@/integrations/supabase/client", () => {
  const builder: {
    select: ReturnType<typeof vi.fn>;
    eq: ReturnType<typeof vi.fn>;
    order: ReturnType<typeof vi.fn>;
    limit: ReturnType<typeof vi.fn>;
    then: (resolve: (value: unknown) => unknown) => Promise<unknown>;
  } = {
    select: vi.fn(),
    eq: vi.fn(),
    order: vi.fn(),
    limit: vi.fn(),
    then: (resolve) => Promise.resolve({ count: 2, error: null }).then(resolve),
  };

  builder.select.mockImplementation((_columns: string, options?: { head?: boolean }) => {
    if (options?.head) unreadCalls.count += 1;
    return builder;
  });
  builder.eq.mockImplementation(() => builder);
  builder.order.mockImplementation(() => builder);
  builder.limit.mockImplementation(async () => {
    listCalls.count += 1;
    return {
      data: [
        {
          id: "n1",
          user_id: "user-123",
          type: "announcement",
          title: "Hello",
          message: "World",
          data: null,
          is_read: false,
          read_at: null,
          created_at: "2026-12-30T12:00:00Z",
        },
      ],
      error: null,
    };
  });

  return {
    supabase: {
      from: vi.fn(() => builder),
    },
  };
});

vi.mock("@/contexts/auth-context", () => ({
  useAuth: vi.fn(),
}));

import {
  NOTIFICATION_INBOX_POLL_MS,
  NOTIFICATION_UNREAD_POLL_MS,
  useNotificationsInbox,
  useUnreadNotificationCount,
} from "./useNotificationsInbox";
import { useAuth } from "@/contexts/auth-context";

const MOCK_USER = { id: "user-123", email: "student@example.com" } as User;

const authValue = (user: User | null): AuthContextType => ({
  user,
  session: null,
  loading: false,
  authError: null,
  signUp: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
  clearAuthError: vi.fn(),
});

const makeClient = () =>
  new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

const wrapperFor = (qc: QueryClient) =>
  ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: qc }, children);

const observerOptions = (qc: QueryClient, queryKey: unknown[]) => {
  const query = qc.getQueryCache().find({ queryKey });
  return query?.observers[0]?.options;
};

describe("notification background traffic", () => {
  beforeEach(() => {
    listCalls.count = 0;
    unreadCalls.count = 0;
    vi.mocked(useAuth).mockReturnValue(authValue(MOCK_USER));
  });

  it("does not load the inbox until a notifications view asks for it", async () => {
    const qc = makeClient();
    const { result } = renderHook(() => useNotificationsInbox({ enabled: false }), {
      wrapper: wrapperFor(qc),
    });

    await waitFor(() => expect(result.current.fetchStatus).toBe("idle"));
    expect(listCalls.count).toBe(0);
  });

  it("loads the inbox when the view is enabled, without a background poll", async () => {
    const qc = makeClient();
    const { result } = renderHook(() => useNotificationsInbox({ enabled: true }), {
      wrapper: wrapperFor(qc),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(listCalls.count).toBe(1);
    expect(observerOptions(qc, ["notifications_inbox", MOCK_USER.id])?.refetchInterval).toBe(false);
  });

  it("polls the inbox only while a notifications page asks for a live interval", async () => {
    const qc = makeClient();
    renderHook(
      () => useNotificationsInbox({ refetchInterval: NOTIFICATION_INBOX_POLL_MS }),
      { wrapper: wrapperFor(qc) },
    );

    await waitFor(() => expect(listCalls.count).toBe(1));
    expect(observerOptions(qc, ["notifications_inbox", MOCK_USER.id])?.refetchInterval).toBe(
      NOTIFICATION_INBOX_POLL_MS,
    );
    expect(NOTIFICATION_INBOX_POLL_MS).toBeGreaterThan(30_000);
  });

  it("polls only the unread count, on a slower interval than 30 seconds", async () => {
    const qc = makeClient();
    const { result } = renderHook(() => useUnreadNotificationCount(), {
      wrapper: wrapperFor(qc),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBe(2);
    expect(unreadCalls.count).toBe(1);
    expect(listCalls.count).toBe(0);
    expect(observerOptions(qc, ["notifications_unread_count", MOCK_USER.id])?.refetchInterval).toBe(
      NOTIFICATION_UNREAD_POLL_MS,
    );
    expect(NOTIFICATION_UNREAD_POLL_MS).toBeGreaterThan(30_000);
  });
});
