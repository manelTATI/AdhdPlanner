// Phone app: reminders are planned by the phone itself, so no calendar file is needed.
// The browser version is saveCalendar.web.ts.
export const needsCalendarFile = false;
export async function saveCalendar(_text: string): Promise<boolean> {
  return false;
}
