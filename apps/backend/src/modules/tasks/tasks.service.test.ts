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

let ownedProjects: Array<{ id: string }> = [{ id: "proj-personal" }];
let memberProjects: Array<{ projectId: string }> = [];
let projectOwnerCheckResult: Record<string, unknown> | null = { id: "proj-personal", userId: "user-1", name: "Personal", isDefault: true };
let projectMemberCheckResult: Record<string, unknown> | null = null;

const projectDelegate = {
  findMany: async () => ownedProjects,
  findFirst: async () => projectOwnerCheckResult,
  findUnique: async () => ({ userId: "user-1" }),
};

const projectMemberDelegate = {
  findMany: async () => memberProjects,
  findUnique: async () => projectMemberCheckResult,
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

describe("TaskService assignee & collaboration (NISKY-17)", () => {
  const service = new TaskService();

  beforeEach(() => {
    lastCreateArgs = null;
    lastUpdateArgs = null;
    findUniqueResult = null;
    ownedProjects = [{ id: "proj-personal" }];
    memberProjects = [];
    projectOwnerCheckResult = { id: "proj-personal", userId: "user-1", name: "Personal", isDefault: true };
    projectMemberCheckResult = null;
  });

  test("create leaves task unassigned by default and rejects non-member assignee", async () => {
    await service.create("user-1", { title: "Sin responsable" });
    expect((lastCreateArgs?.data as Record<string, unknown>).assigneeId).toBeNull();

    projectOwnerCheckResult = null;
    projectMemberCheckResult = null;
    // Creator is owner for role check, wait: getUserRoleInProject uses project.findFirst + projectMember.findUnique
    // To verify non-member assignee rejection cleanly, let creator be a MEMBER and assignee be absent
    let firstCall = true;
    const origFindUnique = projectMemberDelegate.findUnique;
    projectMemberDelegate.findUnique = async () => {
      if (firstCall) {
        firstCall = false;
        return { role: "MEMBER" };
      }
      return null;
    };

    try {
      await expect(
        service.create("user-1", {
          title: "Con ajeno",
          projectId: "proj-shared",
          assigneeId: "outsider-1",
        }),
      ).rejects.toThrow("El asignado debe ser miembro del proyecto");
    } finally {
      projectMemberDelegate.findUnique = origFindUnique;
    }
  });

  test("update clears assignee when moving task to a project where assignee does not participate and lets members edit", async () => {
    ownedProjects = [];
    memberProjects = [{ projectId: "proj-target" }, { projectId: "proj-shared" }];
    findUniqueResult = {
      id: "task-shared",
      userId: "owner-1",
      projectId: "proj-shared",
      title: "Tarea compartida",
      status: "PENDING",
      priority: "NORMAL",
      dueDate: null,
      assigneeId: "member-old",
      recurrenceType: null,
      recurrenceInterval: 1,
      recurrenceDaysOfWeek: [],
      recurrenceDayOfMonth: null,
      recurrenceEndsAt: null,
      recurrenceParentId: null,
      subtasks: [],
    };
    projectOwnerCheckResult = null;
    // Allow getUserRoleInProject on target project for editor ("member-2") while rejecting "member-old"
    const origFindUnique = projectMemberDelegate.findUnique;
    projectMemberDelegate.findUnique = async () => null;
    // First check is for existing.assigneeId ("member-old") -> null; second check is getUserRoleInProject(userId, data.projectId) -> MEMBER
    let calls = 0;
    projectMemberDelegate.findUnique = async () => {
      calls += 1;
      return calls === 1 ? null : { role: "MEMBER" };
    };

    try {
      await service.update("member-2", "task-shared", {
        projectId: "proj-target",
        status: "IN_PROGRESS",
      });
      const updateData = lastUpdateArgs?.data as Record<string, unknown>;
      expect(updateData.projectId).toBe("proj-target");
      expect(updateData.assigneeId).toBeNull();
      expect(updateData.status).toBe("IN_PROGRESS");
    } finally {
      projectMemberDelegate.findUnique = origFindUnique;
    }
  });
});
