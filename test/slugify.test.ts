import { test, expect } from "bun:test";
import { slugify } from "../src/slugify.ts";

test("basic slugification", () => {
  expect(slugify("Hello World")).toBe("hello-world");
});

test("strips special characters", () => {
  expect(slugify("What's Up? (Part 2)")).toBe("whats-up-part-2");
});

test("collapses multiple spaces and hyphens", () => {
  expect(slugify("too   many   spaces")).toBe("too-many-spaces");
  expect(slugify("too---many---hyphens")).toBe("too-many-hyphens");
});

test("trims leading and trailing hyphens", () => {
  expect(slugify("---hello---")).toBe("hello");
});

test("truncates at 80 characters", () => {
  const long = "a".repeat(100);
  expect(slugify(long).length).toBe(80);
});

test("handles empty string", () => {
  expect(slugify("")).toBe("");
});

test("handles whitespace-only input", () => {
  expect(slugify("   ")).toBe("");
});

test("preserves hyphens in titles", () => {
  expect(slugify("A First-Class Experience")).toBe("a-first-class-experience");
});

test("handles unicode by stripping non-word chars", () => {
  expect(slugify("Caf\u00E9 & R\u00E9sum\u00E9")).toBe("caf-rsum");
});
