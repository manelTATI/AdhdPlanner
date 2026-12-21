// "Remind me if I leave" only exists in the web app (the Home Screen app). The phone build has no version yet.
export type LeaveSupport = 'ok' | 'needs-home-screen' | 'blocked' | 'none';

export function leaveSupport(): LeaveSupport {
  return 'none';
}

export async function turnOnLeaveReminder(): Promise<LeaveSupport> {
  return 'none';
}

export function startLeaveReminder() {}
