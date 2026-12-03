import type { AttendanceStatus } from "../../../../api/users/trainer.api";

export const ATTENDANCE_STATUSES: readonly AttendanceStatus[] = [
  "PRESENT",
  "ABSENT",
  "LATE",
  "EXCUSED",
];

export const ATTENDANCE_LIMITS = {
  minSessionHours: 0.01,
  maxSessionHours: 24,
  sessionHoursStep: 0.25,
  maxRemarkLength: 500,
  maxTopicsLength: 500,
  minCorrectionReasonLength: 5,
  maxCorrectionReasonLength: 500,
} as const;
