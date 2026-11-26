import { beforeEach, describe, expect, mock, test } from "bun:test";

process.env.APP_ENCRYPTION_KEY ??= "test-encryption-key-at-least-32-chars-long";
process.env.JWT_ACCESS_SECRET ??= "test-access-secret-at-least-32-chars-long";

let strategyConnectImpl: (input: Record<string, unknown>) => Promise<{ domain: string; username: string; token: string }>;
let strategyFetchImpl: () => Promise<Array<{ key: string; title: string; description: string | null; dueDate: string | null; url: string | null }>>;

let storedAccounts: Array<Record<string, unknown>> = [];
let storedProjects: Array<Record<string, unknown>> = [];
let storedTasks: Array<Record<string, unknown>> = [];
let storedRefs: Array<Record<string, unknown>> = [];
let pushCalls: Array<{ userId: string; payload: Record<string, unknown> }> = [];
let idSeq = 1;

const moodleAccountDelegate = {
  findUnique: async ({ where }: { where: { id?: string } }) =>
    storedAccounts.find((a) => a.id === where.id) ?? null,
  findFirst: async ({ where }: { where: { id?: string; userId?: string } }) =>
    storedAccounts.find((a) => a.id === where.id && a.userId === where.userId) ?? null,
  findMany: async ({ where }: { where?: Record<string, unknown> }) =>
    storedAccounts.filter((a) => (where?.userId ? a.userId === where.userId : true) && (where?.enabled !== undefined ? a.enabled === where.enabled : true)),
  upsert: async ({ where, create, update }: { where: { userId_domain: { userId: string; domain: string } }; create: Record<string, unknown>; update: Record<string, unknown> }) => {
    const existing = storedAccounts.find(
      (a) => a.userId === where.userId_domain.userId && a.domain === where.userId_domain.domain,
    );
    if (existing) {
      Object.assign(existing, update, { updatedAt: new Date() });
      return existing;
    }
    const created = {
      id: `acc-${idSeq++}`,
      projectId: null,
      enabled: true,
      lastSyncAt: null,
      syncError: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...create,
    };
    storedAccounts.push(created);
    return created;
  },
  update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
    const acc = storedAccounts.find((a) => a.id === where.id)!;
    Object.assign(acc, data, { updatedAt: new Date() });
    return acc;
  },
};

const projectDelegate = {
  findFirst: async ({ where }: { where: Record<string, unknown> }) =>
    storedProjects.find(
      (p) =>
        (where.userId === undefined || p.userId === where.userId) &&
        (where.name === undefined || p.name === where.name) &&
        (where.isDefault === undefined || p.isDefault === where.isDefault),
    ) ?? null,
  create: async ({ data }: { data: Record<string, unknown> }) => {
    const created = { id: `proj-${idSeq++}`, isDefault: false, ...data };
    storedProjects.push(created);
    return created;
  },
};

const taskDelegate = {
  findUnique: async ({ where }: { where: { userId_source_sourceRef?: { userId: string; source: string; sourceRef: string } } }) => {
    if (where.userId_source_sourceRef) {
      const k = where.userId_source_sourceRef;
      return storedTasks.find((t) => t.userId === k.userId && t.source === k.source && t.sourceRef === k.sourceRef) ?? null;
    }
    return null;
  },
  findMany: async ({ where }: { where: Record<string, unknown> }) => {
    const notObj = where.NOT as { sourceRef?: { in?: string[] } } | undefined;
    const exclude = new Set(notObj?.sourceRef?.in ?? []);
    const statuses = (where.status as { in?: string[] } | undefined)?.in ?? [];
    const prefix = (where.sourceRef as { startsWith?: string } | undefined)?.startsWith ?? "";
    return storedTasks.filter(
      (t) =>
        t.userId === where.userId &&
        t.source === where.source &&
        String(t.sourceRef ?? "").startsWith(prefix) &&
        (statuses.length === 0 || statuses.includes(String(t.status))) &&
        !exclude.has(String(t.sourceRef ?? "")),
    );
  },
  create: async ({ data }: { data: Record<string, unknown> }) => {
    const created = { id: `task-${idSeq++}`, status: "PENDING", archivedAt: null, completedAt: null, ...data };
    storedTasks.push(created);
    return created;
  },
  update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
    const task = storedTasks.find((t) => t.id === where.id)!;
    Object.assign(task, data);
    return task;
  },
  updateMany: async ({ where, data }: { where: { id: { in: string[] } }; data: Record<string, unknown> }) => {
    const ids = new Set(where.id.in);
    let count = 0;
    for (const task of storedTasks) {
      if (ids.has(String(task.id))) {
        Object.assign(task, data);
        count += 1;
      }
    }
    return { count };
  },
};

const taskReferenceDelegate = {
  upsert: async ({ where, create, update }: { where: { taskId_source_sourceRef: { taskId: string; source: string; sourceRef: string } }; create: Record<string, unknown>; update: Record<string, unknown> }) => {
    const k = where.taskId_source_sourceRef;
    const existing = storedRefs.find((r) => r.taskId === k.taskId && r.source === k.source && r.sourceRef === k.sourceRef);
    if (existing) {
      Object.assign(existing, update);
      return existing;
    }
    const created = { id: `ref-${idSeq++}`, ...create };
    storedRefs.push(created);
    return created;
  },
  deleteMany: async ({ where }: { where: { taskId: string; source: string; sourceRef: string } }) => {
    const before = storedRefs.length;
    storedRefs = storedRefs.filter((r) => !(r.taskId === where.taskId && r.source === where.source && r.sourceRef === where.sourceRef));
    return { count: before - storedRefs.length };
  },
};

mock.module("../../infra/prisma/client", () => ({
  prisma: {
    moodleAccount: moodleAccountDelegate,
    project: projectDelegate,
    task: taskDelegate,
    taskReference: taskReferenceDelegate,
    $transaction: async (ops: Array<Promise<unknown>>) => Promise.all(ops),
  },
}));

mock.module("./strategies", () => ({
  STRATEGIES: {},
  getStrategy: () => ({
    source: "MOODLE",
    prefix: "moodle:",
    connect: (input: Record<string, unknown>) => strategyConnectImpl(input),
    fetchItems: () => strategyFetchImpl(),
  }),
}));

mock.module("../push/push.service", () => ({
  pushService: {
    sendToUser: async (userId: string, payload: Record<string, unknown>) => {
      pushCalls.push({ userId, payload });
    },
  },
}));

mock.module("../../utils/notifications/notification-settings", () => ({
  defaultNotificationSettings: async () => ({
    integrationNews: true,
    integrationErrors: true,
  }),
}));

const { IntegrationService } = await import("./integration.service");

describe("IntegrationService ITLA Moodle (NISKY-26, NISKY-27)", () => {
  const service = new IntegrationService();

  beforeEach(() => {
    storedAccounts = [];
    storedProjects = [{ id: "proj-personal", userId: "u-1", name: "Personal", isDefault: true }];
    storedTasks = [];
    storedRefs = [];
    pushCalls = [];
    idSeq = 1;
    strategyConnectImpl = async () => ({
      domain: "https://aulavirtual.itla.edu.do",
      username: "20240001",
      token: "moodle-secret-token-123",
    });
    strategyFetchImpl = async () => [];
  });

  test("connect rejects invalid credentials without saving, encrypts token, and creates ITLA project (NISKY-26)", async () => {
    strategyConnectImpl = async () => {
      throw new Error("Credenciales inválidas de Moodle");
    };
    await expect(
      service.connect("u-1", "MOODLE", {
        domain: "https://aulavirtual.itla.edu.do",
        username: "20240001",
        password: "wrong",
      }),
    ).rejects.toThrow("Credenciales inválidas de Moodle");
    expect(storedAccounts).toHaveLength(0);

    strategyConnectImpl = async () => ({
      domain: "https://aulavirtual.itla.edu.do",
      username: "20240001",
      token: "moodle-secret-token-123",
    });
    await service.connect("u-1", "MOODLE", {
      domain: "https://aulavirtual.itla.edu.do",
      username: "20240001",
      password: "ok",
    });

    expect(storedAccounts).toHaveLength(1);
    expect(storedAccounts[0]?.tokenCipher).not.toBe("moodle-secret-token-123");
    expect(storedProjects.some((p) => p.name === "ITLA" && p.isDefault === false)).toBe(true);
    expect(storedAccounts[0]?.projectId).toBeDefined();
  });

  test("syncAccount is idempotent, updates metadata, preserves completed/cancelled/archived tasks, computes priorities and completes removed items (NISKY-27 / NISKY-66)", async () => {
    strategyConnectImpl = async () => ({
      domain: "https://aulavirtual.itla.edu.do",
      username: "20240001",
      token: "moodle-secret-token-123",
    });
    await service.connect("u-1", "MOODLE", {
      domain: "https://aulavirtual.itla.edu.do",
      token: "moodle-secret-token-123",
    });
    const accId = String(storedAccounts[0]!.id);
    const now = Date.now();
    const hours = (h: number) => new Date(now + h * 3_600_000).toISOString();

    strategyFetchImpl = async () => [
      { key: "k-urgent", title: "Quiz hoy", description: "Cap 1", dueDate: hours(12), url: "https://aulavirtual.itla.edu.do/mod/quiz/1" },
      { key: "k-high", title: "Práctica", description: "Cap 2", dueDate: hours(48), url: "https://aulavirtual.itla.edu.do/mod/assign/2" },
      { key: "k-normal", title: "Foro", description: "Cap 3", dueDate: hours(120), url: null },
      { key: "k-low", title: "Proyecto", description: "Cap 4", dueDate: hours(240), url: null },
      { key: "k-gone-later", title: "Tarea temporal", description: null, dueDate: hours(36), url: null },
    ];

    const firstCount = await service.syncAccount("MOODLE", accId);
    expect(firstCount).toBe(5);
    expect(storedTasks).toHaveLength(5);
    expect(storedTasks.find((t) => t.sourceRef === `moodle:${accId}:k-urgent`)?.priority).toBe("URGENT");
    expect(storedTasks.find((t) => t.sourceRef === `moodle:${accId}:k-high`)?.priority).toBe("HIGH");
    expect(storedTasks.find((t) => t.sourceRef === `moodle:${accId}:k-normal`)?.priority).toBe("NORMAL");
    expect(storedTasks.find((t) => t.sourceRef === `moodle:${accId}:k-low`)?.priority).toBe("LOW");
    expect(storedRefs).toHaveLength(2);
    expect(pushCalls).toHaveLength(1);

    // User completes k-high locally; k-normal cancelled; k-low archived
    storedTasks.find((t) => t.sourceRef === `moodle:${accId}:k-high`)!.status = "COMPLETED";
    storedTasks.find((t) => t.sourceRef === `moodle:${accId}:k-normal`)!.status = "CANCELLED";
    storedTasks.find((t) => t.sourceRef === `moodle:${accId}:k-low`)!.archivedAt = new Date();

    // Second sync updates k-urgent without duplicating and removes k-gone-later
    strategyFetchImpl = async () => [
      { key: "k-urgent", title: "Quiz actualizado", description: "Cap 1 revisado", dueDate: hours(18), url: "https://aulavirtual.itla.edu.do/mod/quiz/1" },
      { key: "k-high", title: "Práctica editada", description: "Ignorada", dueDate: hours(48), url: "https://aulavirtual.itla.edu.do/mod/assign/2" },
      { key: "k-normal", title: "Foro editado", description: "Ignorado", dueDate: hours(120), url: null },
      { key: "k-low", title: "Proyecto editado", description: "Ignorado", dueDate: hours(240), url: null },
    ];

    await service.syncAccount("MOODLE", accId);
    expect(storedTasks).toHaveLength(5);
    expect(storedTasks.find((t) => t.sourceRef === `moodle:${accId}:k-urgent`)?.title).toBe("Quiz actualizado");
    expect(storedTasks.find((t) => t.sourceRef === `moodle:${accId}:k-high`)?.status).toBe("COMPLETED");
    expect(storedTasks.find((t) => t.sourceRef === `moodle:${accId}:k-high`)?.title).toBe("Práctica");
    expect(storedTasks.find((t) => t.sourceRef === `moodle:${accId}:k-normal`)?.status).toBe("CANCELLED");
    expect(storedTasks.find((t) => t.sourceRef === `moodle:${accId}:k-low`)?.title).toBe("Proyecto");

    const disappeared = storedTasks.find((t) => t.sourceRef === `moodle:${accId}:k-gone-later`);
    expect(disappeared?.status).toBe("COMPLETED");
    expect(disappeared?.completedAt).toBeInstanceOf(Date);
  });
});
