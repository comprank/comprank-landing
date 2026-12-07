import { getProfileOptions, LEAD_CONTEXTS, leadSchema } from "../lib/lead-schema";
// @ts-expect-error Bun executes these tests; production intentionally has no @types/bun dependency.
import { expect, test } from "bun:test";

const base = {
  firstName: "Ada",
  lastName: "Lovelace",
  email: "ada@example.com",
  timeline: "3-months",
};

test("general form keeps the fitness profiles, without the race organizer", () => {
  expect(getProfileOptions("general").map((option) => option.label)).toEqual([
    "Coach",
    "Propriétaire de box",
    "Autre",
  ]);
  expect(LEAD_CONTEXTS.general.timelineQuestion).toBe(
    "Vous organisez une compétition ?",
  );
});

test("Backyard form leads with the race organizer profile", () => {
  expect(getProfileOptions("backyard").map((option) => option.label)).toEqual([
    "Organisateur de course / association",
    "Autre",
  ]);
  expect(LEAD_CONTEXTS.backyard.timelineQuestion).toBe(
    "Vous organisez une Backyard ?",
  );
});

test("schema accepts a Backyard race organizer", () => {
  const parsed = leadSchema.safeParse({
    ...base,
    profile: "race-organizer",
    context: "backyard",
  });
  expect(parsed.success).toBe(true);
  expect(parsed.data?.context).toBe("backyard");
});

test("context defaults to general and rejects unknown audiences", () => {
  const parsed = leadSchema.safeParse({ ...base, profile: "coach" });
  expect(parsed.data?.context).toBe("general");
  expect(
    leadSchema.safeParse({ ...base, profile: "coach", context: "marathon" })
      .success,
  ).toBe(false);
});
