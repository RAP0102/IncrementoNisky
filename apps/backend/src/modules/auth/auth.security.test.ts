import bcrypt from "bcrypt";
import type { NextFunction, Request, Response } from "express";
import { beforeEach, describe, expect, mock, test } from "bun:test";
import { AppError } from "../../utils/errors/handler";

process.env.JWT_ACCESS_SECRET ??= "test-access-secret-at-least-32-chars-long";

type StoredUser = {
  id: string;
  email: string;
  username: string | null;
  passwordHash: string;
  name: string | null;
  role: "ADMIN" | "USER";
  avatarUrl: string | null;
  isActive: boolean;
  lastLoginAt: Date | null;
};

type StoredRefresh = {
  id: string;
  userId: string;
  tokenHash: string;
  userAgent: string | null;
  ip: string | null;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
};

let users: StoredUser[] = [];
let refreshTokens: StoredRefresh[] = [];
let createdProjects: Array<{ userId: string; name: string; isDefault: boolean }> = [];
const redisCounters = new Map<string, number>();

mock.module("../../infra/redis/client", () => ({
  REDIS_LOG_PREFIX: "[redis-test]",
  redis: {
    incr: async (key: string) => {
      const next = (redisCounters.get(key) ?? 0) + 1;
      redisCounters.set(key, next);
      return next;
    },
    expire: async () => 1,
    ping: async () => "PONG",
  },
  socketPresence: { refreshIntervalMs: 30_000 },
  trackPresence: async () => undefined,
  isUserInChat: async () => false,
}));

const prismaDelegates = {
  user: {
    findFirst: async ({ where }: { where: { OR?: Array<{ email?: string; username?: string }> } }) => {
      const clauses = where.OR ?? [];
      return (
        users.find((u) =>
          clauses.some((clause) => (clause.email && u.email === clause.email) || (clause.username && u.username === clause.username)),
        ) ?? null
      );
    },
    findUnique: async ({ where }: { where: { id?: string; email?: string; username?: string } }) => {
      return (
        users.find(
          (u) =>
            (where.id !== undefined && u.id === where.id) ||
            (where.email !== undefined && u.email === where.email) ||
            (where.username !== undefined && u.username === where.username),
        ) ?? null
      );
    },
    update: async ({ where, data }: { where: { id: string }; data: Partial<StoredUser> }) => {
      const target = users.find((u) => u.id === where.id);
      if (!target) throw new Error("User not found");
      Object.assign(target, data);
      return target;
    },
    create: async ({ data }: { data: { email: string; username?: string | null; name: string; passwordHash: string; role: "ADMIN" | "USER" } }) => {
      const created: StoredUser = {
        id: `user-${users.length + 1}`,
        email: data.email,
        username: data.username ?? null,
        name: data.name,
        passwordHash: data.passwordHash,
        role: data.role,
        avatarUrl: null,
        isActive: true,
        lastLoginAt: null,
      };
      users.push(created);
      return created;
    },
  },
  refreshToken: {
    findMany: async ({ where }: { where: { userId: string; revokedAt: null; expiresAt: { gt: Date } } }) =>
      refreshTokens.filter((t) => t.userId === where.userId && t.revokedAt === null && t.expiresAt > where.expiresAt.gt),
    findUnique: async ({ where }: { where: { id: string } }) => {
      const row = refreshTokens.find((t) => t.id === where.id);
      if (!row) return null;
      const user = users.find((u) => u.id === row.userId);
      return user ? { ...row, user } : null;
    },
    create: async ({ data }: { data: Omit<StoredRefresh, "revokedAt" | "createdAt"> }) => {
      const row: StoredRefresh = { ...data, revokedAt: null, createdAt: new Date() };
      refreshTokens.push(row);
      return row;
    },
    updateMany: async ({ where, data }: { where: { id?: string | { in: string[] }; revokedAt: null }; data: { revokedAt: Date } }) => {
      const ids = typeof where.id === "string" ? [where.id] : where.id?.in ?? [];
      let count = 0;
      for (const row of refreshTokens) {
        if (ids.includes(row.id) && row.revokedAt === null) {
          row.revokedAt = data.revokedAt;
          count += 1;
        }
      }
      return { count };
    },
  },
  project: {
    create: async ({ data }: { data: { userId: string; name: string; isDefault: boolean } }) => {
      createdProjects.push(data);
      return { id: `project-${createdProjects.length}`, ...data };
    },
  },
};

const prismaMock = {
  ...prismaDelegates,
  $transaction: async <T>(cb: (tx: typeof prismaDelegates) => Promise<T>) => cb(prismaDelegates),
};

mock.module("../../infra/prisma/client", () => ({ prisma: prismaMock }));

const { AuthService } = await import("./auth.service");
const { loginRateLimit } = await import("./login-rate-limit.middleware");

describe("AuthService security & acceptance criteria (NISKY-8, NISKY-9)", () => {
  beforeEach(async () => {
    users = [
      {
        id: "u1",
        email: "ronni@itla.edu.do",
        username: "ronni_dev",
        passwordHash: await bcrypt.hash("Password1", 4),
        name: "Ronni",
        role: "USER",
        avatarUrl: null,
        isActive: true,
        lastLoginAt: null,
      },
      {
        id: "u2",
        email: "disabled@itla.edu.do",
        username: "disabled_user",
        passwordHash: await bcrypt.hash("Password1", 4),
        name: "Disabled",
        role: "USER",
        avatarUrl: null,
        isActive: false,
        lastLoginAt: null,
      },
    ];
    refreshTokens = [];
    createdProjects = [];
    redisCounters.clear();
  });

  test("logs in with email or @username (with or without @) and updates lastLoginAt", async () => {
    const service = new AuthService();
    const byEmail = await service.login({ identifier: "RONNI@ITLA.EDU.DO", password: "Password1" }, {});
    expect(byEmail.user.id).toBe("u1");
    expect(users[0]?.lastLoginAt).toBeInstanceOf(Date);

    const byHandle = await service.login({ identifier: "@ronni_dev", password: "Password1" }, {});
    expect(byHandle.user.id).toBe("u1");

    const byRawUsername = await service.login({ identifier: "ronni_dev", password: "Password1" }, {});
    expect(byRawUsername.user.id).toBe("u1");
  });

  test("returns generic 'Credenciales inválidas' for wrong password or unknown user", async () => {
    const service = new AuthService();
    await expect(service.login({ identifier: "ronni@itla.edu.do", password: "WrongPassword1" }, {})).rejects.toMatchObject({
      code: "UNAUTHORIZED",
      message: "Credenciales inválidas",
    });
    await expect(service.login({ identifier: "nonexistent@itla.edu.do", password: "Password1" }, {})).rejects.toMatchObject({
      code: "UNAUTHORIZED",
      message: "Credenciales inválidas",
    });
  });

  test("blocks disabled account login with 'Tu cuenta está deshabilitada'", async () => {
    const service = new AuthService();
    await expect(service.login({ identifier: "disabled@itla.edu.do", password: "Password1" }, {})).rejects.toMatchObject({
      code: "FORBIDDEN",
      message: "Tu cuenta está deshabilitada",
    });
  });

  test("registers new user with Personal default project and rejects duplicate email or username", async () => {
    const service = new AuthService();
    const registered = await service.register(
      { name: "Nuevo", email: "nuevo@itla.edu.do", username: "nuevo_user", password: "Password1" },
      {},
    );
    expect(registered.accessToken).toBeTruthy();
    expect(createdProjects).toEqual([{ userId: registered.user.id, name: "Personal", isDefault: true }]);

    await expect(
      service.register({ name: "Dup", email: "nuevo@itla.edu.do", password: "Password1" }, {}),
    ).rejects.toMatchObject({ code: "CONFLICT", message: "El correo ya está registrado" });

    await expect(
      service.register({ name: "DupUser", email: "otro@itla.edu.do", username: "nuevo_user", password: "Password1" }, {}),
    ).rejects.toMatchObject({ code: "CONFLICT", message: "Ese nombre de usuario ya está en uso" });
  });

  test("rotates refresh token with 7-day window and blocks disabled user on refresh", async () => {
    const service = new AuthService();
    const initial = await service.login({ identifier: "ronni@itla.edu.do", password: "Password1" }, {});
    const stored = refreshTokens.find((t) => t.id === initial.refreshTokenId)!;
    const ttlDays = Math.round((stored.expiresAt.getTime() - stored.createdAt.getTime()) / (24 * 60 * 60 * 1000));
    expect(ttlDays).toBe(7);

    const rotated = await service.refresh(initial.refreshToken, {});
    expect(rotated.refreshToken).not.toBe(initial.refreshToken);
    expect(stored.revokedAt).not.toBeNull();

    users[0]!.isActive = false;
    await expect(service.refresh(rotated.refreshToken, {})).rejects.toMatchObject({
      code: "FORBIDDEN",
      message: "Tu cuenta está deshabilitada",
    });
  });

  test("rate limits login after 5 attempts per account or 20 attempts per IP", async () => {
    const headers = new Map<string, string>();
    const res = { setHeader: (k: string, v: string) => headers.set(k, v) } as unknown as Response;

    const invoke = (identifier: string, ip: string) =>
      new Promise<unknown>((resolve) => {
        const req = { body: { identifier }, ip, socket: { remoteAddress: ip } } as unknown as Request;
        const next: NextFunction = (err?: unknown) => resolve(err ?? null);
        void loginRateLimit(req, res, next);
      });

    for (let i = 0; i < 5; i += 1) {
      expect(await invoke(i % 2 === 0 ? "@ronni_dev" : "ronni_dev", `10.0.0.${i}`)).toBeNull();
    }
    const sixthAccountAttempt = await invoke("ronni_dev", "10.0.0.99");
    expect(sixthAccountAttempt).toBeInstanceOf(AppError);
    expect((sixthAccountAttempt as AppError).code).toBe("RATE_LIMITED");
    expect((sixthAccountAttempt as AppError).message).toBe("Demasiados intentos. Inténtalo más tarde");
    expect(headers.get("Retry-After")).toBe("900");

    for (let i = 0; i < 20; i += 1) {
      expect(await invoke(`user_${i}@itla.edu.do`, "192.168.1.50")).toBeNull();
    }
    const twentyFirstIpAttempt = await invoke("user_other@itla.edu.do", "192.168.1.50");
    expect((twentyFirstIpAttempt as AppError).code).toBe("RATE_LIMITED");
    expect((twentyFirstIpAttempt as AppError).message).toBe("Demasiados intentos. Inténtalo más tarde");
  });
});
