import { describe, expect, it } from "vitest";
import {
  canSubmitReelLike,
  isReelDoubleTap,
  REEL_DOUBLE_TAP_WINDOW_MS,
} from "@/lib/reel-interactions";

describe("reel engagement gestures", () => {
  it("recognizes a second tap inside the double-tap window", () => {
    expect(isReelDoubleTap(1000, 1000 + REEL_DOUBLE_TAP_WINDOW_MS - 1)).toBe(true);
  });

  it("does not treat a tap at the end of the window as a double tap", () => {
    expect(isReelDoubleTap(1000, 1000 + REEL_DOUBLE_TAP_WINDOW_MS)).toBe(false);
  });

  it("does not submit a like that is already active", () => {
    expect(canSubmitReelLike(true, false)).toBe(false);
  });

  it("does not submit another like while one is pending", () => {
    expect(canSubmitReelLike(false, true)).toBe(false);
  });

  it("allows a new like when unliked and idle", () => {
    expect(canSubmitReelLike(false, false)).toBe(true);
  });
});