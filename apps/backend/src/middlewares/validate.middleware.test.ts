import { describe, expect, test } from "bun:test";
import type { Request, Response } from "express";
import { taskQuerySchema } from "../modules/tasks/tasks.validator";
import { validateQuery } from "./validate.middleware";

describe("validateQuery", () => {
  test("persists transformed query values on the request", async () => {
    const rawQuery = { page: "2" };
    let parsedQuery: unknown;
    const req = {
      get query() {
        return { ...rawQuery };
      },
    } as unknown as Request;

    await validateQuery(taskQuerySchema)(req, {} as Response, () => {
      parsedQuery = req.query;
    });

    expect(parsedQuery).toEqual({ page: 2, limit: 50, sort: "priority", order: "desc", due: "ALL" });
  });
});
