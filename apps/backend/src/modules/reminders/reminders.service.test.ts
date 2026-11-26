import { beforeEach, describe, expect, mock, test } from "bun:test";
import { AppError } from "../../utils/errors/handler";

let createdPayloads: Array<Record<string, unknown>> = [];
let updatedPayloads: Array<{ where: unknown; data: Record<string, unknown> }> = [];
let foundFirstReminder: Record<string, unknown> | null = null;
let findManyResult: Array<Record<string, unknown>> = [];

const reminderDelegate = {
  findMany: async () => findManyResult,
  findFirst: async () => foundFirstReminder,
  create: async ({ data }: { data: Record<string, unknown> }) => {
    createdPayloads.push(data);
    return { id: "rem-1", ...data };
  },
  update: async ({ where, data }: { where: unknown; data: Record<string, unknown> }) => {
    updatedPayloads.push({ where, data });
    return { ...(foundFirstReminder ?? { id: "rem-1" }), ...data };
  },
  deleteMany: async () => ({ count: foundFirstReminder ? 1 : 0 }),
};

mock.module("../../infra/prisma/client", () => ({
  prisma: {
    reminder: reminderDelegate,
  },
}));

const { ReminderService } = await import("./reminders.service");

describe("ReminderService (NISKY-25)", () => {
  const service = new ReminderService();
  const userId = "user-1";

  beforeEach(() => {
    createdPayloads = [];
    updatedPayloads = [];
    foundFirstReminder = null;
    findManyResult = [];
  });

  test("rejects creating a reminder with a past triggerAt", async () => {
    const past = new Date(Date.now() - 60_000).toISOString();
    await expect(
      service.create(userId, {
        title: "Recordatorio pasado",
        triggerAt: past,
        timezone: "America/Santo_Domingo",
        repeatInterval: 1,
        repeatDaysOfWeek: [],
      }),
    ).rejects.toThrow(AppError);

    expect(createdPayloads).toHaveLength(0);
  });

  test("creates a reminder with a future triggerAt and repeat settings", async () => {
    const future = new Date(Date.now() + 3_600_000).toISOString();
    const created = await service.create(userId, {
      title: "Entregar práctica ITLA",
      body: "Subir PDF",
      triggerAt: future,
      timezone: "America/Santo_Domingo",
      repeatType: "WEEKLY",
      repeatInterval: 1,
      repeatDaysOfWeek: [1, 3],
    });

    expect(created.title).toBe("Entregar práctica ITLA");
    expect(createdPayloads[0]?.repeatType).toBe("WEEKLY");
    expect(createdPayloads[0]?.timezone).toBe("America/Santo_Domingo");
  });

  test("snoozes an owned reminder by adding minutes and clearing sentAt", async () => {
    const before = Date.now();
    foundFirstReminder = {
      id: "rem-1",
      userId,
      title: "Tomar descanso",
      triggerAt: new Date(before - 5_000),
      isActive: true,
    };

    await service.snooze(userId, "rem-1", { minutes: 15 });

    expect(updatedPayloads).toHaveLength(1);
    const nextTrigger = updatedPayloads[0]?.data.triggerAt as Date;
    expect(nextTrigger.getTime()).toBeGreaterThanOrEqual(before + 15 * 60_000 - 1000);
    expect(updatedPayloads[0]?.data.sentAt).toBeNull();
    expect(updatedPayloads[0]?.data.isActive).toBe(true);
  });

  test("resolves a one-off reminder on accept by deactivating and setting resolvedAt", async () => {
    foundFirstReminder = {
      id: "rem-1",
      userId,
      title: "Llamar",
      triggerAt: new Date(Date.now() - 10_000),
      timezone: "America/Santo_Domingo",
      repeatType: null,
      repeatInterval: 1,
      repeatDaysOfWeek: [],
      repeatDayOfMonth: null,
      isActive: true,
    };

    await service.resolve(userId, "rem-1", { action: "accept" });

    expect(updatedPayloads).toHaveLength(1);
    expect(updatedPayloads[0]?.data.isActive).toBe(false);
    expect(updatedPayloads[0]?.data.resolvedAt).toBeInstanceOf(Date);
  });

  test("resolves a recurring reminder on accept by scheduling the next occurrence", async () => {
    const baseTrigger = new Date(Date.now() - 60_000);
    foundFirstReminder = {
      id: "rem-rec",
      userId,
      title: "Revisar correo",
      triggerAt: baseTrigger,
      timezone: "America/Santo_Domingo",
      repeatType: "DAILY",
      repeatInterval: 1,
      repeatDaysOfWeek: [],
      repeatDayOfMonth: null,
      isActive: true,
    };

    await service.resolve(userId, "rem-rec", { action: "accept" });

    expect(updatedPayloads).toHaveLength(1);
    expect(updatedPayloads[0]?.data.isActive).toBe(true);
    expect(updatedPayloads[0]?.data.sentAt).toBeNull();
    expect((updatedPayloads[0]?.data.triggerAt as Date).getTime()).toBeGreaterThan(baseTrigger.getTime());
  });

  test("rejects resolving snooze with a past triggerAt", async () => {
    foundFirstReminder = {
      id: "rem-1",
      userId,
      title: "Cita",
      triggerAt: new Date(Date.now() - 10_000),
      timezone: "America/Santo_Domingo",
      repeatType: null,
      repeatInterval: 1,
      repeatDaysOfWeek: [],
      repeatDayOfMonth: null,
      isActive: true,
    };

    await expect(
      service.resolve(userId, "rem-1", {
        action: "snooze",
        triggerAt: new Date(Date.now() - 30_000).toISOString(),
      }),
    ).rejects.toThrow("La fecha del recordatorio debe ser futura");
  });
});
