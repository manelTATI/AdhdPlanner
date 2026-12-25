// The little window that stays on top of other apps only exists in some computer browsers (floatingTimer.web.ts).
export const canFloat = () => false;
export async function openFloatingTimer(): Promise<boolean> {
  return false;
}
