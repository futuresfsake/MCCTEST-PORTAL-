import {
  certificate_type_enum,
  clearance_request_status_enum,
  enrollment_status_enum,
} from '../generated/prisma/client';

/** A request in any of these states is still "open" for its enrollment. */
export const OPEN_CLEARANCE_STATUSES: clearance_request_status_enum[] = [
  clearance_request_status_enum.PENDING_VALIDATION,
  clearance_request_status_enum.TRAINER_VALIDATED,
  clearance_request_status_enum.REGISTRAR_VALIDATED,
  clearance_request_status_enum.PROCESSED,
];

/** Enrollment states a trainee may ask a clearance for. */
export const CLEARANCE_ENROLLMENT_STATUSES: enrollment_status_enum[] = [
  enrollment_status_enum.ENROLLED,
  enrollment_status_enum.COMPLETED,
];

/** The certificates on the form, in the order they are printed. */
export const REQUESTABLE_CERTIFICATES = [
  certificate_type_enum.COC,
  certificate_type_enum.COT,
  certificate_type_enum.OTHER,
] as const;

export const MAX_PURPOSE_LENGTH = 500;
export const MAX_OTHER_LENGTH = 100;

/** Printed on the paper form: "Control No.: MCCTEST00____". */
export const CONTROL_NUMBER_PREFIX = 'MCCTEST00';

/** The trainer's remark on validate and reason on reject (decision T-43). */
export const TRAINER_REMARKS_MAX = 1000;

/**
 * The views of the trainer's list. Left out, the list shows what waits for the
 * trainer. `DECIDED` is the trainer's Request history: what this trainer
 * already validated or rejected.
 */
export const TRAINER_CLEARANCE_VIEWS = [
  'WAITING',
  'ALL',
  'VALIDATED_BY_ME',
  'REJECTED_BY_ME',
  'DECIDED',
] as const;
export type TrainerClearanceView = (typeof TRAINER_CLEARANCE_VIEWS)[number];
