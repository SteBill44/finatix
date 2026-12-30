import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

const inboxCalls = vi.hoisted(() => ({ enabled: [] as boolean[] }));
const unreadRefetch = vi.hoisted(() => vi.fn());

vi.mock("@/hooks/useNotificationsInbox", () => ({
  useNotificationsInbox: (options?: { enabled?: boolean }) => {
    inboxCalls.enabled.push(options?.enabled ?? true);
    return {
      data: options?.enabled
        ? [
            {
              id: "n1",
              title: "Enrolment confirmed",
              message: "You can start BA1.",
              type: "enrollment",
              is_read: false,
              created_at: "2026-12-30T12:00:00Z",
            },
          ]
        : [],
      isLoading: false,
      isFetching: false,
    };
  },
  useUnreadNotificationCount: () => ({ data: 1, refetch: unreadRefetch }),
  useMarkNotificationRead: () => ({ mutate: vi.fn() }),
  useMarkAllNotificationsRead: () => ({ mutate: vi.fn() }),
}));

import NotificationsBell from "./NotificationsBell";

afterEach(() => {
  cleanup();
  inboxCalls.enabled = [];
  unreadRefetch.mockClear();
});

describe("NotificationsBell background loading", () => {
  it("keeps the unread badge without fetching the list until the menu opens", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <NotificationsBell />
      </MemoryRouter>,
    );

    expect(screen.getByText("1")).toBeInTheDocument();
    expect(inboxCalls.enabled.at(-1)).toBe(false);
    expect(screen.queryByText("Enrolment confirmed")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Notifications" }));

    expect(inboxCalls.enabled.at(-1)).toBe(true);
    expect(unreadRefetch).toHaveBeenCalled();
    expect(await screen.findByText("Enrolment confirmed")).toBeInTheDocument();
  });
});
