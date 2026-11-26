import { describe, expect, test } from "bun:test";
import { universityNameFor } from "./university-catalog";

describe("university catalog", () => {
  test("recognizes ITLA URLs by host and rejects other institutions", () => {
    expect(universityNameFor("https://aulavirtual.itla.edu.do/mod/assign/view.php?id=1")).toBe("ITLA");
    expect(universityNameFor("https://campusvirtual.uteco.edu.do/user/managetoken.php")).toBeNull();
  });
});
