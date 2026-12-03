export function canBrowseSocialLists(userId: string | null | undefined): boolean {
  return Boolean(userId);
}