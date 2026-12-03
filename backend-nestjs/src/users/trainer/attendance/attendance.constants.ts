import { attendance_status_enum } from '../../../generated/prisma/client';
import { attendanceCountsTowardHours } from '../../../common/attendance/attendance-hours';

export const ATTENDANCE_STATUSES = Object.values(attendance_status_enum);
export const MIN_SESSION_HOURS = 0.01;
export const MAX_SESSION_HOURS = 24;
export const SESSION_HOURS_STEP = 0.25;
export const MAX_ATTENDANCE_REMARK_LENGTH = 500;
export const MIN_CORRECTION_REASON_LENGTH = 5;
export const MAX_CORRECTION_REASON_LENGTH = 500;
export const MAX_TOPICS_LENGTH = 500;

export function isHoursCompleted(status: attendance_status_enum): boolean {
  return attendanceCountsTowardHours(status);
}

// The hours suggested for a new session must be hours the save accepts:
// rounded to the nearest step, at least one step when the class has any
// scheduled time, and never above the maximum. No scheduled time stays 0,
// so the trainer has to enter the hours.
export function suggestedSessionHours(scheduledHours: number): number {
  if (!(scheduledHours > 0)) return 0;
  const rounded =
    Math.round(scheduledHours / SESSION_HOURS_STEP) * SESSION_HOURS_STEP;
  return Math.min(MAX_SESSION_HOURS, Math.max(SESSION_HOURS_STEP, rounded));
}
