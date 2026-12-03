/** Limits shared by the setup and grading endpoints. */
export const COMPETENCY_CODE_MAX = 20;
export const COMPETENCY_TITLE_MAX = 200;
export const SOURCE_REFERENCE_MAX = 200;
export const OUTCOME_NUMBER_MIN = 1;
export const OUTCOME_NUMBER_MAX = 999;
export const OUTCOME_DESCRIPTION_MAX = 500;
export const REMARKS_MAX = 500;
export const CORRECTION_REASON_MIN = 5;
export const CORRECTION_REASON_MAX = 500;
/** Most results one save may carry. */
export const RESULTS_PER_SAVE_MAX = 200;
export const SETUP_HISTORY_PAGE_SIZE = 20;

export const STALE_SETUP_MESSAGE =
  'This was changed by someone else. Reload to see the latest version.';
export const STALE_RESULT_MESSAGE =
  'A result was changed since you opened it. Reload to see the latest results.';
