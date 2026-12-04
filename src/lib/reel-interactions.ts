export const REEL_DOUBLE_TAP_WINDOW_MS = 320;

export function isReelDoubleTap(previousTapAt: number, currentTapAt: number): boolean {
  return previousTapAt > 0 && currentTapAt - previousTapAt < REEL_DOUBLE_TAP_WINDOW_MS;
}

export function canSubmitReelLike(isLiked: boolean, isPending: boolean): boolean {
  return !isLiked && !isPending;
}