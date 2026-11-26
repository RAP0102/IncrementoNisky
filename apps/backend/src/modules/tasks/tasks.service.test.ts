import { DateTime } from "luxon";
import { beforeEach, describe, expect, mock, test } from "bun:test";
import { createTaskSchema, type TaskQueryDto } from "./tasks.validator";

let lastFindManyArgs: Record<string, unknown> | null = null;
let lastCreateArgs: Record<string, unknown> | null = null;
let lastUpdateArgs: Record<string, unknown> | null = null;
let findUniqueResult: Record<string, unknown> | null = null;
let findManyResult: Array<Record<string, unknown>> = [];
let countResult = 0;

const taskDelegate = {
  findMany: async (args: Record<string, unknown>) => {
    lastFindManyArgs = args;
    return findManyResult;
  },
  count: async () => countResult,
  findFirst: async () => null,
  findUnique: async () => findUniqueResult,
  create: async (args: Record<string, unknown>) => {
    lastCreateArgs = args;
    const data = args.data as Record<string, unknown>;
    return {
      id: "task-created",
      subtasks: [],
      ...data,
    };
  },
  update: async (args: Record<string, unknown>) => {
    lastUpdateArgs = args;
    const data = args.data as Record<string, unknown>;
    return {
      ...(findUniqueResult ?? { id: "task-1", subtasks: [] }),
      ...data,
    };
  },
};

const projectDelegate = {
  findMany: async () => [{ id: "proj-personal" }],
  findFirst: async () => ({ id: "proj-personal", userId: "user-1", name: "Personal", isDefault: true }),
  findUnique: async () => ({ userId: "user-1" }),
};

const projectMemberDelegate = {
  findMany: async () => [],
  findUnique: async () => null,
};

mock.module("../../infra/prisma/client", () => ({
  prisma: {
    task: taskDelegate,
    project: projectDelegate,
    projectMember: projectMemberDelegate,
  },
}));

mock.module("../../config/socket.emit", () => ({
  emitToUsers: () => {},
}));

const { TaskService } = await import("./tasks.service");

describe("TaskService (NISKY-11, NISKY-12, NISKY-13)", () => {
  const service = new TaskService();
  const userId = "user-1";

  beforeEach(() => {
    lastFindManyArgs = null;
    lastCreateArgs = null;
    lastUpdateArgs = null;
    findUniqueResult = null;
    findManyResult = [];
    countResult = 0;
  });

  test("create defaults to Personal project, DB-default priority/status and 23:59 Santo Domingo for date-only dueDate", async () => {
    const parsed = createTaskSchema.parse({
      title: "Preparar informe",
      dueDate: "2026-11-26",
    });
    const created = await service.create(userId, parsed);

    const data = lastCreateArgs?.data as Record<string, unknown>;
    expect(data.projectId).toBe("proj-personal");
    expect(data.priority).toBeUndefined();
    expect(data.status).toBeUndefined();
    expect(data.completedAt).toBeNull();

    const dueLocal = DateTime.fromJSDate(data.dueDate as Date).setZone("America/Santo_Domingo");
    expect(dueLocal.toISODate()).toBe("2026-11-26");
    expect(dueLocal.hour).toBe(23);
    expect(dueLocal.minute).toBe(59);
    expect(created.subtaskCount).toBe(0);
    expect(created.completedSubtasks).toBe(0);
  });

  test("update sets completedAt when completing, clears it when reopening, allows clearing dueDate, and computes subtask progress", async () => {
    findUniqueResult = {
      id: "task-1",
      userId,
      projectId: "proj-personal",
      title: "Estudiar",
      status: "PENDING",
      priority: "NORMAL",
      dueDate: new Date("2026-11-28T15:00:00.000Z"),
      assigneeId: null,
      recurrenceType: null,
      recurrenceInterval: 1,
      recurrenceDaysOfWeek: [],
      recurrenceDayOfMonth: null,
      recurrenceEndsAt: null,
      recurrenceParentId: null,
      subtasks: [
        { id: "sub-1", completed: true, order: 0 },
        { id: "sub-2", completed: false, order: 1 },
      ],
    };

    const completed = await service.update(userId, "task-1", {
      status: "COMPLETED",
      dueDate: null,
    });
    expect((lastUpdateArgs?.data as Record<string, unknown>).completedAt).toBeInstanceOf(Date);
    expect((lastUpdateArgs?.data as Record<string, unknown>).dueDate).toBeNull();
    expect(completed.subtaskCount).toBe(2);
    expect(completed.completedSubtasks).toBe(1);

    await service.update(userId, "task-1", { status: "PENDING" });
    expect((lastUpdateArgs?.data as Record<string, unknown>).completedAt).toBeNull();
  });

  test("list uses default pageSize 50, case-insensitive q filter, and __unassigned__ filter", async () => {
    findManyResult = [
      { id: "t-1", title: "Examen", subtasks: [{ completed: true }, { completed: true }] },
    ];
    countResult = 1;

    const result = await service.list(userId, {
      page: 1,
      sort: "dueDate",
      order: "asc",
      due: "ALL",
      q: "examen",
      assigneeId: "__unassigned__",
    } as TaskQueryDto);

    expect(lastFindManyArgs?.take).toBe(50);
    expect(result.meta.itemsPerPage).toBe(50);
    expect(result.data[0]?.subtaskCount).toBe(2);
    expect(result.data[0]?.completedSubtasks).toBe(2);

    const where = lastFindManyArgs?.where as Record<string, unknown>;
    expect(where.assigneeId).toBeNull();
    expect(where.AND).toEqual([
      {
        OR: [
          { title: { contains: "examen", mode: "insensitive" } },
          { description: { contains: "examen", mode: "insensitive" } },
        ],
      },
    ]);
  });
});
