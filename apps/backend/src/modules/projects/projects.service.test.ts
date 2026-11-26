import { beforeEach, describe, expect, mock, test } from "bun:test";
import { AppError } from "../../utils/errors/handler";

let projectCount = 0;
let duplicateProject: Record<string, unknown> | null = null;
let foundProject: Record<string, unknown> | null = null;
let foundDefaultProject: Record<string, unknown> | null = { id: "proj-personal", userId: "owner-1", name: "Personal", isDefault: true };
let foundInviter: Record<string, unknown> | null = { email: "owner@example.com", name: "Owner" };
let foundInvitee: Record<string, unknown> | null = null;
let foundUserById: Record<string, unknown> | null = null;
let existingMember: Record<string, unknown> | null = null;
let existingInvitation: Record<string, unknown> | null = null;
let memberRoleInProject: "OWNER" | "MEMBER" | null = null;

let projectUpdates: Array<Record<string, unknown>> = [];
let taskUpdates: Array<Record<string, unknown>> = [];
let timeBlockUpdates: Array<Record<string, unknown>> = [];
let invitationCreates: Array<Record<string, unknown>> = [];
let invitationUpdates: Array<Record<string, unknown>> = [];
let invitationDeletes: Array<unknown> = [];
let memberCreates: Array<Record<string, unknown>> = [];
let pushCalls: Array<{ userId: string; payload: Record<string, unknown> }> = [];
let pushShouldFail = false;
let deletedProjectIds: string[] = [];

const prismaDelegates = {
  project: {
    count: async () => projectCount,
    findFirst: async ({ where }: { where?: Record<string, unknown> }) => {
      if (where?.isDefault === true) return foundDefaultProject;
      if (where?.name) return duplicateProject;
      if (where?.userId && foundProject && foundProject.userId !== where.userId) return null;
      return foundProject;
    },
    findUnique: async () => foundProject,
    create: async ({ data }: { data: Record<string, unknown> }) => ({ id: "proj-new", ...data }),
    update: async (args: Record<string, unknown>) => {
      projectUpdates.push(args);
      return { ...(foundProject ?? { id: "proj-1" }), ...(args.data as Record<string, unknown>) };
    },
    delete: async ({ where }: { where: { id: string } }) => {
      deletedProjectIds.push(where.id);
      return { id: where.id };
    },
    findMany: async () => (foundProject ? [{ id: foundProject.id }] : []),
  },
  projectMember: {
    findUnique: async () => existingMember ?? (memberRoleInProject === "MEMBER" ? { role: "MEMBER" } : null),
    findMany: async () => [],
    create: async (args: { data: Record<string, unknown> }) => {
      memberCreates.push(args.data);
      return { id: "pm-1", ...args.data };
    },
    deleteMany: async () => ({ count: 0 }),
  },
  projectInvitation: {
    findUnique: async () => existingInvitation,
    findFirst: async () => existingInvitation,
    create: async ({ data }: { data: Record<string, unknown> }) => {
      invitationCreates.push(data);
      return { id: "inv-1", status: "PENDING", ...data };
    },
    update: async (args: Record<string, unknown>) => {
      invitationUpdates.push(args);
      return { id: "inv-1", ...(args.data as Record<string, unknown>) };
    },
    delete: async (args: unknown) => {
      invitationDeletes.push(args);
      return { id: "inv-1" };
    },
    deleteMany: async () => ({ count: 0 }),
  },
  task: {
    updateMany: async (args: Record<string, unknown>) => {
      taskUpdates.push(args);
      return { count: 1 };
    },
  },
  timeBlock: {
    updateMany: async (args: Record<string, unknown>) => {
      timeBlockUpdates.push(args);
      return { count: 1 };
    },
  },
  user: {
    findUnique: async ({ where }: { where: Record<string, unknown> }) => {
      if (where.id === "owner-1") return foundInviter;
      if (where.id) return foundUserById;
      return foundInvitee;
    },
  },
};

mock.module("../../infra/prisma/client", () => ({
  prisma: {
    ...prismaDelegates,
    $transaction: async (ops: Array<Promise<unknown>>) => Promise.all(ops),
  },
}));

mock.module("../push/push.service", () => ({
  pushService: {
    sendToUser: async (userId: string, payload: Record<string, unknown>) => {
      if (pushShouldFail) throw new AppError("BAD_REQUEST", "Las notificaciones no están configuradas");
      pushCalls.push({ userId, payload });
    },
  },
}));

mock.module("../../config/socket.emit", () => ({
  emitToUsers: () => {},
}));

const { ProjectService } = await import("./projects.service");

describe("ProjectService (NISKY-15, NISKY-16)", () => {
  const service = new ProjectService();

  beforeEach(() => {
    projectCount = 0;
    duplicateProject = null;
    foundProject = { id: "proj-1", userId: "owner-1", name: "ITLA", isDefault: false };
    foundDefaultProject = { id: "proj-personal", userId: "owner-1", name: "Personal", isDefault: true };
    foundInviter = { email: "owner@example.com", name: "Owner" };
    foundInvitee = null;
    foundUserById = null;
    existingMember = null;
    existingInvitation = null;
    memberRoleInProject = null;
    projectUpdates = [];
    taskUpdates = [];
    timeBlockUpdates = [];
    invitationCreates = [];
    invitationUpdates = [];
    invitationDeletes = [];
    memberCreates = [];
    pushCalls = [];
    pushShouldFail = false;
    deletedProjectIds = [];
  });

  test("enforces max 20 projects and rejects duplicate project name (NISKY-15)", async () => {
    projectCount = 20;
    await expect(service.create("owner-1", { name: "Proyecto 21" })).rejects.toThrow("Has alcanzado el límite de proyectos");

    projectCount = 3;
    duplicateProject = { id: "proj-existing" };
    await expect(service.create("owner-1", { name: "ITLA" })).rejects.toThrow("Ya tienes un proyecto con ese nombre");
  });

  test("blocks non-owner edit/delete and protects Personal from rename/delete/share (NISKY-15)", async () => {
    memberRoleInProject = "MEMBER";
    await expect(service.update("member-1", "proj-1", { name: "Nuevo" })).rejects.toThrow(AppError);
    await expect(service.delete("member-1", "proj-1")).rejects.toThrow("Solo el propietario puede realizar esta acción");

    foundProject = { id: "proj-personal", userId: "owner-1", name: "Personal", isDefault: true };
    await expect(service.update("owner-1", "proj-personal", { name: "Trabajo" })).rejects.toThrow("El proyecto por defecto no se puede renombrar");
    await expect(service.delete("owner-1", "proj-personal")).rejects.toThrow("El proyecto por defecto no se puede eliminar");
    await expect(service.inviteMember("owner-1", "proj-personal", "alguien@example.com")).rejects.toThrow("El proyecto por defecto no se puede compartir");
  });

  test("deleting project moves owner tasks to Personal and unlinks timeblocks (NISKY-15)", async () => {
    await service.delete("owner-1", "proj-1");

    expect(taskUpdates).toContainEqual({
      where: { userId: "owner-1", projectId: "proj-1" },
      data: { projectId: "proj-personal" },
    });
    expect(taskUpdates).toContainEqual({
      where: { projectId: "proj-1", userId: { not: "owner-1" } },
      data: { projectId: null },
    });
    expect(timeBlockUpdates).toContainEqual({
      where: { userId: "owner-1", projectId: "proj-1" },
      data: { projectId: null },
    });
    expect(deletedProjectIds).toEqual(["proj-1"]);
  });

  test("validates invite edge cases for non-existent user, self, member, and pending duplicate (NISKY-16)", async () => {
    await expect(service.inviteMember("owner-1", "proj-1", "nadie@example.com")).rejects.toThrow("El usuario no existe en Nisky");
    await expect(service.inviteMember("owner-1", "proj-1", "@noexiste")).rejects.toThrow("El usuario no existe en Nisky");

    foundInvitee = { id: "owner-1", email: "owner@example.com", username: "owner", name: "Owner" };
    await expect(service.inviteMember("owner-1", "proj-1", "@owner")).rejects.toThrow("No puedes invitarte a ti mismo");

    foundInvitee = { id: "user-2", email: "u2@example.com", username: "user2", name: "User 2" };
    existingMember = { id: "pm-1" };
    await expect(service.inviteMember("owner-1", "proj-1", "@user2")).rejects.toThrow("El usuario ya es miembro");

    existingMember = null;
    existingInvitation = { id: "inv-old", status: "PENDING" };
    await expect(service.inviteMember("owner-1", "proj-1", "u2@example.com")).rejects.toThrow("Ya hay una invitación pendiente para este email");
  });

  test("sends invitation with push notification, accepts as MEMBER notifying owner, and allows owner cancel (NISKY-16)", async () => {
    foundInvitee = { id: "user-2", email: "u2@example.com", username: "user2", name: "User 2" };
    existingInvitation = { id: "inv-declined", status: "DECLINED" };

    await service.inviteMember("owner-1", "proj-1", "@user2");
    expect(invitationDeletes).toHaveLength(1);
    expect(invitationCreates).toEqual([{ projectId: "proj-1", invitedById: "owner-1", email: "u2@example.com" }]);
    expect(pushCalls[0]?.userId).toBe("user-2");

    foundUserById = { email: "u2@example.com", username: "user2" };
    existingInvitation = { id: "inv-1", projectId: "proj-1", email: "u2@example.com", status: "PENDING" };
    await service.acceptInvitation("user-2", "inv-1");

    expect(memberCreates).toEqual([{ projectId: "proj-1", userId: "user-2", role: "MEMBER" }]);
    expect(invitationUpdates[0]?.data).toEqual({ status: "ACCEPTED" });
    expect(pushCalls[1]?.userId).toBe("owner-1");

    await service.cancelInvitation("owner-1", "inv-1");
    expect(invitationDeletes).toHaveLength(2);
  });

  test("inviteMember and acceptInvitation succeed even when Web Push is unconfigured locally (v1.0.1)", async () => {
    pushShouldFail = true;
    foundInvitee = { id: "user-2", email: "u2@example.com", username: "user2", name: "User 2" };
    await expect(service.inviteMember("owner-1", "proj-1", "@user2")).resolves.toMatchObject({
      projectId: "proj-1",
      email: "u2@example.com",
    });

    foundUserById = { email: "u2@example.com", username: "user2" };
    existingInvitation = { id: "inv-1", projectId: "proj-1", email: "u2@example.com", status: "PENDING" };
    await expect(service.acceptInvitation("user-2", "inv-1")).resolves.toEqual({ success: true });
  });
});
