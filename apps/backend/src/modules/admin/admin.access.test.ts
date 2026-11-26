import type { NextFunction, Request, Response } from "express";
import { beforeEach, describe, expect, mock, test } from "bun:test";
import { AppError } from "../../utils/errors/handler";
import { requireAdmin } from "../../middlewares/auth.middleware";

type MockUser = {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: "ADMIN" | "USER";
  isActive: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
};

let users: MockUser[] = [];
let createdProjects: Array<{ userId: string; name: string; isDefault: boolean }> = [];

const prismaDelegates = {
  user: {
    findMany: async ({ skip = 0, take = 10 }: { skip?: number; take?: number } = {}) =>
      users.slice(skip, skip + take).map(({ passwordHash: _ph, ...u }) => u),
    count: async ({ where }: { where?: { role?: "ADMIN" | "USER" } } = {}) =>
      where?.role ? users.filter((u) => u.role === where.role).length : users.length,
    findUnique: async ({ where }: { where: { id?: string; email?: string } }) =>
      users.find((u) => (where.id && u.id === where.id) || (where.email && u.email === where.email)) ?? null,
    create: async ({ data }: { data: { email: string; name: string; passwordHash: string; role: "ADMIN" | "USER" } }) => {
      const created: MockUser = {
        id: `u-${users.length + 1}`,
        email: data.email,
        name: data.name,
        passwordHash: data.passwordHash,
        role: data.role,
        isActive: true,
        lastLoginAt: null,
        createdAt: new Date(),
      };
      users.push(created);
      const { passwordHash: _ph, ...rest } = created;
      return rest;
    },
    update: async ({ where, data }: { where: { id: string }; data: Partial<MockUser> }) => {
      const target = users.find((u) => u.id === where.id)!;
      Object.assign(target, data);
      const { passwordHash: _ph, ...rest } = target;
      return rest;
    },
    delete: async ({ where }: { where: { id: string } }) => {
      users = users.filter((u) => u.id !== where.id);
    },
  },
  project: {
    create: async ({ data }: { data: { userId: string; name: string; isDefault: boolean } }) => {
      createdProjects.push(data);
      return { id: `p-${createdProjects.length}`, ...data };
    },
  },
  setting: {
    upsert: async () => undefined,
  },
};

const prismaMock = {
  ...prismaDelegates,
  $transaction: async <T>(cb: (tx: typeof prismaDelegates) => Promise<T>) => cb(prismaDelegates),
};

mock.module("../../infra/prisma/client", () => ({ prisma: prismaMock }));

const { AdminService } = await import("./admin.service");

describe("Admin RBAC & user management rules (NISKY-10)", () => {
  beforeEach(() => {
    users = [
      {
        id: "admin-1",
        email: "admin@nisky.local",
        name: "Admin",
        passwordHash: "hash",
        role: "ADMIN",
        isActive: true,
        lastLoginAt: null,
        createdAt: new Date(),
      },
      {
        id: "user-1",
        email: "student@itla.edu.do",
        name: "Student",
        passwordHash: "hash",
        role: "USER",
        isActive: true,
        lastLoginAt: null,
        createdAt: new Date(),
      },
    ];
    createdProjects = [];
  });

  test("requireAdmin rejects USER with 403 FORBIDDEN and allows ADMIN", () => {
    let userErr: unknown;
    requireAdmin({ user: { id: "user-1", email: "student@itla.edu.do", role: "USER" } } as Request, {} as Response, ((e?: unknown) => {
      userErr = e;
    }) as NextFunction);
    expect(userErr).toBeInstanceOf(AppError);
    expect((userErr as AppError).http).toBe(403);

    let adminErr: unknown = "unset";
    requireAdmin({ user: { id: "admin-1", email: "admin@nisky.local", role: "ADMIN" } } as Request, {} as Response, ((e?: unknown) => {
      adminErr = e;
    }) as NextFunction);
    expect(adminErr).toBeUndefined();
  });

  test("paginates users 10 by 10 and provisions Personal project when creating user", async () => {
    const service = new AdminService();
    const created = await service.createUser({
      name: "Nuevo Estudiante",
      email: "nuevo@itla.edu.do",
      password: "Password1",
      role: "USER",
    });
    expect(created.email).toBe("nuevo@itla.edu.do");
    expect(createdProjects).toEqual([{ userId: created.id, name: "Personal", isDefault: true }]);

    const page = await service.listUsers({ page: 1, limit: 10, isActive: undefined, sort: "createdAt", order: "desc" });
    expect(page.meta.itemsPerPage).toBe(10);
    expect(page.data.length).toBe(3);
  });

  test("blocks self-demotion, self-deactivation, self-deletion, and demoting/deleting last admin", async () => {
    const service = new AdminService();

    await expect(service.updateUser("admin-1", { role: "USER" }, "admin-1")).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: "No puedes quitarte el rol de administrador",
    });

    await expect(service.updateUser("admin-1", { isActive: false }, "admin-1")).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: "No puedes deshabilitar tu propia cuenta",
    });

    await expect(service.deleteUser("admin-1", "admin-1")).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: "No puedes eliminar tu propia cuenta",
    });

    // Another admin trying to demote or delete the only admin (if only 1 admin exists)
    await expect(service.updateUser("admin-1", { role: "USER" }, "other-requester")).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: "No puedes quitar el rol al último administrador",
    });

    await expect(service.deleteUser("admin-1", "other-requester")).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: "No puedes eliminar al último administrador",
    });
  });
});
