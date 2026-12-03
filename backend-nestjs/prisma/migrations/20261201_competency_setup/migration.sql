-- Competency setup: the per-program list and its append-only history.
-- The competency tables hold no data before this.

-- All or nothing: if any statement fails, none of the changes stay.
BEGIN;

-- CreateEnum
CREATE TYPE "competency_change_enum" AS ENUM ('CREATED', 'EDITED', 'RETIRED', 'REACTIVATED', 'REORDERED', 'DELETED');

-- CreateEnum
CREATE TYPE "competency_entity_enum" AS ENUM ('COMPETENCY', 'OUTCOME');

-- AlterTable
ALTER TABLE "competency" ADD COLUMN     "is_active" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "source_reference" VARCHAR(200),
ADD COLUMN     "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "updated_by" UUID;

-- AlterTable
ALTER TABLE "learning_outcome" ADD COLUMN     "is_active" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "updated_by" UUID;

-- Unit codes may be up to 20 characters.
ALTER TABLE "competency" ALTER COLUMN "competency_code" SET DATA TYPE VARCHAR(20);

-- CreateTable
CREATE TABLE "competency_setup_history" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "program_id" UUID NOT NULL,
    "entity_type" "competency_entity_enum" NOT NULL,
    "entity_id" UUID NOT NULL,
    "change_type" "competency_change_enum" NOT NULL,
    "old_values" JSONB,
    "new_values" JSONB,
    "changed_by" UUID NOT NULL,
    "changed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "competency_setup_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_competency_setup_history_program" ON "competency_setup_history"("program_id", "changed_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "competency_program_id_competency_code_key" ON "competency"("program_id", "competency_code");

-- CreateIndex
CREATE UNIQUE INDEX "learning_outcome_competency_id_outcome_number_key" ON "learning_outcome"("competency_id", "outcome_number");

-- AddForeignKey
ALTER TABLE "competency" ADD CONSTRAINT "competency_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "competency_setup_history" ADD CONSTRAINT "competency_setup_history_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "competency_setup_history" ADD CONSTRAINT "competency_setup_history_changed_by_fkey" FOREIGN KEY ("changed_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "learning_outcome" ADD CONSTRAINT "learning_outcome_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- The three TESDA categories, added only where they are missing.
INSERT INTO "competency_category" ("category_name")
SELECT v.name::"competency_category_enum"
FROM (VALUES ('BASIC'), ('COMMON'), ('CORE')) AS v(name)
WHERE NOT EXISTS (
    SELECT 1 FROM "competency_category" c
    WHERE c."category_name" = v.name::"competency_category_enum"
);

-- Row level security, as for every table in "public".
ALTER TABLE "competency_setup_history" ENABLE ROW LEVEL SECURITY;

-- One code per program, whatever its capital letters.
CREATE UNIQUE INDEX "competency_program_id_competency_code_lower_key" ON "competency" ("program_id", lower("competency_code"));

-- The setup history is kept for auditing: the database refuses to change,
-- delete or empty it.
CREATE FUNCTION "refuse_history_change"() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
    RAISE EXCEPTION 'The table % keeps its history: % is not allowed', TG_TABLE_NAME, TG_OP
        USING ERRCODE = 'restrict_violation';
END $$;

CREATE TRIGGER "competency_setup_history_no_change"
BEFORE UPDATE OR DELETE ON "competency_setup_history"
FOR EACH ROW EXECUTE FUNCTION "refuse_history_change"();

CREATE TRIGGER "competency_setup_history_no_truncate"
BEFORE TRUNCATE ON "competency_setup_history"
FOR EACH STATEMENT EXECUTE FUNCTION "refuse_history_change"();

COMMIT;
