import { expect, it } from "vitest";
import { findingPriorityLabel, parseFindingPriorityFilter } from "@/lib/finding-priority";

it("displays only P1 through P7 and Unknown for other ranks", () => {
  expect([1, 2, 3, 4, 5, 6, 7].map(findingPriorityLabel)).toEqual(["P1", "P2", "P3", "P4", "P5", "P6", "P7"]);
  for (const rank of [null, undefined, 0, 8, 90]) expect(findingPriorityLabel(rank)).toBe("Unknown");
});

it("parses priority links including the legacy unknown rank", () => {
  for (const input of ["Unknown", "90", "P90"]) expect(parseFindingPriorityFilter(input)).toBe("Unknown");
  for (const input of ["1", "P1", " p1 "]) expect(parseFindingPriorityFilter(input)).toBe("P1");
  for (const input of [undefined, "", "P8", "99"]) expect(parseFindingPriorityFilter(input)).toBeUndefined();
});
