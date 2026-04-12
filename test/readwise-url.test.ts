import { describe, expect, test } from "bun:test";
import { canonicalReadwiseUrl } from "../src/readwise-url.ts";

describe("canonicalReadwiseUrl", () => {
  test("builds a canonical Reader URL when missing", () => {
    expect(canonicalReadwiseUrl("01abc")).toBe("https://read.readwise.io/read/01abc");
  });

  test("normalizes legacy document_raw URLs", () => {
    expect(canonicalReadwiseUrl("01abc", "https://readwise.io/reader/document_raw/01abc")).toBe(
      "https://read.readwise.io/read/01abc",
    );
  });

  test("normalizes /new/read URLs", () => {
    expect(canonicalReadwiseUrl("01abc", "https://read.readwise.io/new/read/01abc")).toBe(
      "https://read.readwise.io/read/01abc",
    );
  });

  test("leaves non-Readwise URLs alone", () => {
    expect(canonicalReadwiseUrl("01abc", "https://example.com/article")).toBe(
      "https://example.com/article",
    );
  });
});
