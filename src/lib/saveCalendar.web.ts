// A web app can't ring when it is closed, but the phone's own calendar can. This hands it a calendar file:
// the share sheet on phones, a download elsewhere. Nothing goes to a server.
export const needsCalendarFile = true;

export async function saveCalendar(text: string): Promise<boolean> {
  const file = new File([text], 'mochi-reminders.ics', { type: 'text/calendar' });
  const phone = window.matchMedia('(pointer: coarse)').matches;
  if (phone && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false; // you closed the share sheet
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return true;
}
