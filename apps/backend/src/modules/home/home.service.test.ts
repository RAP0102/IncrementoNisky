import { DateTime } from "luxon";
import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from "bun:test";
import { timeBlockService } from "../timeblocks/timeblocks.service";
import { taskScheduleService } from "../task-schedules/task-schedules.service";

let lastUrgentWhere: Record<string, unknown> | null = null;
let mockActiveBlock: Record<string, unknown> | null = null;
let mockBlocks: Array<Record<string, unknown>> = [];
let mockEvents: Array<Record<string, unknown>> = [];
let mockTodaySchedules: Array<Record<string, unknown>> = [];
let mockUrgentTasks: Array<Record<string, unknown>> = [];
let mockFutureTasks: Array<Record<string, unknown>> = [];
let mockHabits: Array<Record<string, unknown>> = [];
let mockHabitEntries: Array<Record<string, unknown>> = [];

const prismaMock = {
  project: {
    findFirst: async () => ({ id: "proj-personal", userId: "u-1", name: "Personal", isDefault: true }),
    findMany: async () => [],
  },
  timeBlock: {
    findMany: async () => mockBlocks,
  },
  timeBlockException: {
    findMany: async () => [],
  },
  calendarEvent: {
    findMany: async () => mockEvents,
  },
  task: {
    findMany: async ({ where }: { where: Record<string, unknown> }) => {
      if (where.schedules) {
        lastUrgentWhere = where;
        return mockUrgentTasks;
      }
      return mockFutureTasks;
    },
    count: async () => 0,
  },
  pomodoroSession: {
    findMany: async () => [],
  },
  habit: {
    findMany: async () => mockHabits,
  },
  habitEntry: {
    findMany: async () => mockHabitEntries,
  },
};

mock.module("../../infra/prisma/client", () => ({
  prisma: prismaMock,
}));

const { HomeService } = await import("./home.service");

describe("HomeService overview & habitsMatrix (NISKY-24)", () => {
  const service = new HomeService();
  let activeNowSpy: ReturnType<typeof spyOn>;
  let schedulesListSpy: ReturnType<typeof spyOn>;

  beforeEach(() => {
    lastUrgentWhere = null;
    mockActiveBlock = null;
    mockBlocks = [];
    mockEvents = [];
    mockTodaySchedules = [];
    mockUrgentTasks = [];
    mockFutureTasks = [];
    mockHabits = [];
    mockHabitEntries = [];

    activeNowSpy = spyOn(timeBlockService, "activeNow").mockImplementation(async () => mockActiveBlock as never);
    schedulesListSpy = spyOn(taskScheduleService, "list").mockImplementation(async () => mockTodaySchedules as never);
  });

  afterEach(() => {
    activeNowSpy.mockRestore();
    schedulesListSpy.mockRestore();
  });

  test("overview consolidates active block tasks, urgent backlog (overdue/today/HIGH+URGENT without date), future blocks/tasks and nextActivity", async () => {
    const tomorrow = DateTime.now().setZone("America/Santo_Domingo").plus({ days: 1 });
    const tomorrowDow = tomorrow.weekday % 7;

    mockActiveBlock = { id: "blk-1", name: "Estudio ITLA", startMin: 600, endMin: 720 };
    mockBlocks = [
      {
        id: "blk-1",
        name: "Estudio ITLA",
        startMin: 600,
        endMin: 720,
        daysOfWeek: [tomorrowDow],
        repeatEveryWeeks: 1,
        repeatEndsAt: null,
        recurrenceStartsAt: tomorrow.startOf("day").toJSDate(),
        createdAt: tomorrow.startOf("day").toJSDate(),
        project: { id: "proj-1", name: "ITLA", color: "#1e3a5f" },
      },
    ];
    mockTodaySchedules = [
      {
        timeBlockId: "blk-1",
        occurrence: { occurs: true, startMin: 600, endMin: 720, exceptionId: null },
        task: { id: "task-blk", title: "Leer cap 3", status: "PENDING" },
      },
    ];
    mockUrgentTasks = [{ id: "task-urgent", title: "Entregar hoy", priority: "HIGH", status: "PENDING" }];
    mockFutureTasks = [{ id: "task-tomorrow", title: "Parcial", priority: "NORMAL", status: "PENDING" }];

    const result = await service.overview("u-1");

    expect(result.activeBlock?.id).toBe("blk-1");
    expect(result.blockTasks).toHaveLength(1);
    expect(result.blockTasks[0]?.id).toBe("task-blk");
    expect(result.urgentTasks).toHaveLength(1);
    expect(result.futureTasks).toHaveLength(1);
    expect(result.futureBlocks.length).toBeGreaterThanOrEqual(1);
    expect(result.nextActivity?.kind).toBe("TIME_BLOCK");

    const orClauses = (lastUrgentWhere?.OR as Array<Record<string, unknown>>) ?? [];
    expect(orClauses.some((clause) => "priority" in clause)).toBe(true);
  });

  test("habitsMatrix marks todayCompleted and isDueToday accurately", async () => {
    const now = DateTime.now().setZone("America/Santo_Domingo");
    const todayDate = now.startOf("day").toJSDate();
    mockHabits = [
      {
        id: "hab-1",
        userId: "u-1",
        name: "Repasar apuntes",
        color: "#4a7c59",
        frequency: "DAILY",
        targetDays: 7,
        daysOfWeek: [],
        archived: false,
        createdAt: todayDate,
      },
    ];
    mockHabitEntries = [{ habitId: "hab-1", date: todayDate, completed: true }];

    const matrix = await service.habitsMatrix("u-1");
    expect(matrix.habits).toHaveLength(1);
    expect(matrix.habits[0]?.todayCompleted).toBe(true);
    expect(matrix.habits[0]?.isDueToday).toBe(true);
  });
});
