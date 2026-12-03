import { describe, expect, it } from "vitest";
import { canBrowseSocialLists } from "@/lib/social-access";

describe("social list visibility", () => {
  it("requires sign-in to browse profiles", () => {
    expect(canBrowseSocialLists(null)).toBe(false);
  });

  it("requires sign-in to browse follower lists", () => {
    expect(canBrowseSocialLists(undefined)).toBe(false);
  });

  it("requires sign-in to browse shared live streams", () => {
    expect(canBrowseSocialLists("")).toBe(false);
  });

  it("allows signed-in users to browse social lists", () => {
    expect(canBrowseSocialLists("reader-123")).toBe(true);
  });
});