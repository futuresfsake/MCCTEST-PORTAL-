-- Grading: the current results and the append-only attempt history.

-- All or nothing: if any statement fails, none of the changes stay.
BEGIN;

-- CreateEnum
CREATE TYPE "assessment_method_enum" AS ENUM ('WRITTEN', 'PRACTICAL', 'ORAL');

-- AlterTable
ALTER TABLE "trainee_outcome_status" ADD COLUMN     "assessment_method" "assessment_method_enum",
ADD COLUMN     "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateTable
CREATE TABLE "outcome_assessment_history" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "enrollment_id" UUID NOT NULL,
    "learning_outcome_id" UUID NOT NULL,
    "attempt_number" INTEGER NOT NULL,
    "status" "outcome_status_enum" NOT NULL,
    "assessment_method" "assessment_method_enum",
    "date_checked" DATE NOT NULL,
    "remarks" TEXT,
    "reason" TEXT,
    "assessed_by" UUID NOT NULL,
    "assessed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "outcome_assessment_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "outcome_assessment_history_attempt_key" ON "outcome_assessment_history"("enrollment_id", "learning_outcome_id", "attempt_number");

-- CreateIndex
CREATE UNIQUE INDEX "trainee_outcome_status_enrollment_id_learning_outcome_id_key" ON "trainee_outcome_status"("enrollment_id", "learning_outcome_id");

-- AddForeignKey
ALTER TABLE "outcome_assessment_history" ADD CONSTRAINT "outcome_assessment_history_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "enrollments"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "outcome_assessment_history" ADD CONSTRAINT "outcome_assessment_history_learning_outcome_id_fkey" FOREIGN KEY ("learning_outcome_id") REFERENCES "learning_outcome"("learning_outcome_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "outcome_assessment_history" ADD CONSTRAINT "outcome_assessment_history_assessed_by_fkey" FOREIGN KEY ("assessed_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- Row level security, as for every table in "public".
ALTER TABLE "outcome_assessment_history" ENABLE ROW LEVEL SECURITY;

-- The attempt history is kept for auditing, as the setup history is: the
-- database refuses to change, delete or empty it (decision T-26).
-- "refuse_history_change" comes from 20261201_competency_setup.
CREATE TRIGGER "outcome_assessment_history_no_change"
BEFORE UPDATE OR DELETE ON "outcome_assessment_history"
FOR EACH ROW EXECUTE FUNCTION "refuse_history_change"();

CREATE TRIGGER "outcome_assessment_history_no_truncate"
BEFORE TRUNCATE ON "outcome_assessment_history"
FOR EACH STATEMENT EXECUTE FUNCTION "refuse_history_change"();

COMMIT;
