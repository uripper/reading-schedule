import type { AppState } from "@oblomov/domain/app-state";
import { toKey } from "@oblomov/domain/dates";
import { reminderSlots } from "@oblomov/domain/reminders";
import { targetAt } from "@oblomov/domain/timer";
import { vibrate } from "@tauri-apps/plugin-haptics";
/** Native reminders, timer alerts, haptics, wake lock, and celebration. */
import {
    cancel,
    isPermissionGranted,
    pending,
    requestPermission,
    Schedule,
    sendNotification,
} from "@tauri-apps/plugin-notification";
import confetti from "canvas-confetti";

const isNative = () => "__TAURI_INTERNALS__" in globalThis;
const isMobile = () =>
    isNative() && /Android|iPhone|iPad/u.test(navigator.userAgent);

/** Tauri needs signed 32-bit numbers; the human-readable key is hashed consistently. */
export function notificationId(key: string): number {
    let hash = 2166136261;
    for (const char of key) {
        hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
    }
    return hash >>> 1 || 1;
}

interface Notice {
    id: number;
    title: string;
    body: string;
    at: Date;
}
function notices(state: AppState, now: Date): Notice[] {
    const reminders = reminderSlots(state.habits, state.log, { now }).map(
        (slot) => {
            const names = slot.habitIds.map(
                (id) =>
                    state.habits.find((habit) => habit.id === id)?.name ??
                    "Habit",
            );
            const key = `rem|${slot.day}|${slot.time}|${slot.habitIds.join(",")}`;
            return {
                id: notificationId(key),
                title: "Oblomov",
                body: names.join(", "),
                at: new Date(`${slot.day}T${slot.time}:00`),
            };
        },
    );
    const timers = Object.entries(state.timers).flatMap(([id, startedAt]) => {
        const habit = state.habits.find((item) => item.id === id);
        if (!habit) {
            return [];
        }
        const at = targetAt(
            habit,
            state.log[id]?.[toKey(new Date(startedAt))],
            startedAt,
        );
        return at && at > now.getTime()
            ? [
                  {
                      id: notificationId(`timer|${id}`),
                      title: "Oblomov",
                      body: `${habit.name} timer target reached`,
                      at: new Date(at),
                  },
              ]
            : [];
    });
    return [...reminders, ...timers];
}

async function permission(): Promise<boolean> {
    if (await isPermissionGranted()) {
        return true;
    }
    return (await requestPermission()) === "granted";
}

async function syncNotifications(state: AppState): Promise<void> {
    if (!isMobile()) {
        return;
    }
    const expected = notices(state, new Date());
    if (!(await permission())) {
        return;
    }
    const existing = (await pending()).filter(
        (notice) => notice.title === "Oblomov",
    );
    const ids = new Set(expected.map((notice) => notice.id));
    const remove = existing
        .filter((notice) => !ids.has(notice.id))
        .map((notice) => notice.id);
    if (remove.length) {
        await cancel(remove);
    }
    const old = new Set(existing.map((notice) => notice.id));
    for (const notice of expected) {
        if (!old.has(notice.id)) {
            sendNotification({
                id: notice.id,
                title: notice.title,
                body: notice.body,
                schedule: Schedule.at(notice.at),
            });
        }
    }
}

let wakeLock: WakeLockSentinel | null = null;
async function syncWakeLock(state: AppState): Promise<void> {
    if (!isNative() || !("wakeLock" in navigator)) {
        return;
    }
    if (Object.keys(state.timers).length && !wakeLock) {
        wakeLock = await navigator.wakeLock.request("screen");
    }
    if (!Object.keys(state.timers).length && wakeLock) {
        await wakeLock.release();
        wakeLock = null;
    }
}

/** Reconcile device state after every local change. */
export async function syncDevice(state: AppState): Promise<void> {
    await Promise.all([syncNotifications(state), syncWakeLock(state)]);
}

export async function haptic(): Promise<void> {
    if (!isNative()) {
        return;
    }
    if (isMobile()) {
        await vibrate(1);
    } else if ("vibrate" in navigator) {
        navigator.vibrate(25);
    }
}

export async function celebrate(message: string): Promise<void> {
    const toast = document.createElement("div");
    toast.className = "celebration-toast";
    toast.role = "status";
    toast.textContent = message;
    document.body.append(toast);
    setTimeout(() => toast.remove(), 4000);
    if (document.createElement("canvas").getContext("2d")) {
        await confetti({
            particleCount: 70,
            spread: 65,
            disableForReducedMotion: true,
        });
    }
    await haptic();
}
