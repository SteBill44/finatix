import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("background backend traffic", () => {
  it("does not open presence channels from the shared layout", () => {
    const layout = read("src/components/layout/Layout.tsx");
    expect(layout).not.toMatch(/useTrackUserPresence|useActiveUsers|all-visitors-presence|authenticated-users-presence/);
    expect(existsSync(join(process.cwd(), "src/hooks/useActiveUsers.ts"))).toBe(false);
  });

  it("does not poll the notifications list from the navbar bell", () => {
    const bell = read("src/components/notifications/NotificationsBell.tsx");
    const inbox = read("src/hooks/useNotificationsInbox.ts");
    expect(bell).toMatch(/useNotificationsInbox\(\{\s*enabled:\s*open\s*\}\)/);
    expect(inbox).not.toMatch(/refetchInterval:\s*30000/);
    expect(inbox).toMatch(/NOTIFICATION_UNREAD_POLL_MS/);
  });

  it("retires the live visitor counter on the admin performance screen", () => {
    const screen = read("src/components/admin/PerformanceMonitoring.tsx");
    expect(screen).toMatch(/Live visitor counts retired/);
    expect(screen).not.toMatch(/On Site Now|Logged In Users|useActiveUsers|useRecordVisitorSnapshot/);
  });
});
