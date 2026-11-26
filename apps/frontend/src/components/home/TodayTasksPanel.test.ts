import { describe, expect, test } from "bun:test";
import type { Task } from "@/types/entities";
import { getTodayUrgentTasks } from "./TodayTasksPanel";

function makeTask(overrides: Partial<Task>): Task {
  return {
    id: "t-1",
    userId: "u-1",
    title: "Tarea",
    description: null,
    status: "PENDING",
    priority: "NORMAL",
    dueDate: null,
    completedAt: null,
    archivedAt: null,
    source: "MANUAL",
    sourceRef: null,
    projectId: null,
    order: 0,
    pomodoroEstimate: 0,
    pomodoroCount: 0,
    assigneeId: null,
    recurrenceType: null,
    recurrenceInterval: 1,
    recurrenceDaysOfWeek: [],
    recurrenceDayOfMonth: null,
    recurrenceEndsAt: null,
    recurrenceParentId: null,
    createdAt: "2026-11-26T00:00:00.000Z",
    updatedAt: "2026-11-26T00:00:00.000Z",
    ...overrides,
  };
}

describe("getTodayUrgentTasks (NISKY-24)", () => {
  test("groups overdue, due today, and unscheduled HIGH/URGENT tasks in order while excluding normal unscheduled or completed tasks", () => {
    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
    const tomorrow = new Date(now.getTime() + 48 * 60 * 60 * 1000).toISOString();
    const todayIso = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 18, 0, 0).toISOString();

    const list = getTodayUrgentTasks([
      makeTask({ id: "normal-no-date", priority: "NORMAL", dueDate: null }),
      makeTask({ id: "future", priority: "URGENT", dueDate: tomorrow }),
      makeTask({ id: "done-today", status: "COMPLETED", priority: "URGENT", dueDate: todayIso }),
      makeTask({ id: "high-no-date", priority: "HIGH", dueDate: null }),
      makeTask({ id: "urgent-no-date", priority: "URGENT", dueDate: null }),
      makeTask({ id: "today-low", priority: "LOW", dueDate: todayIso }),
      makeTask({ id: "today-urgent", priority: "URGENT", dueDate: todayIso }),
      makeTask({ id: "overdue", priority: "NORMAL", dueDate: yesterday }),
    ], 10);

    expect(list.map((t) => t.id)).toEqual([
      "overdue",
      "today-urgent",
      "today-low",
      "urgent-no-date",
      "high-no-date",
    ]);
  });
});
