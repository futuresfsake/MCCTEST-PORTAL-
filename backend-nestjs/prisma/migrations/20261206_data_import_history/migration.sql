-- MP-44: one row per confirmed legacy Excel import: who, when, which file
-- and how many rows were inserted or not. Kept for auditing like the other
-- histories: "refuse_history_change" comes from 20261201_competency_setup.

-- All or nothing: if any statement fails, none of the changes stay.
BEGIN;

CREATE TABLE "data_import_history" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "imported_by" UUID NOT NULL,
    "imported_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "file_name" VARCHAR(255) NOT NULL,
    "program_name" VARCHAR(50) NOT NULL,
    "total_rows" INTEGER NOT NULL,
    "inserted_count" INTEGER NOT NULL,
    "rejected_count" INTEGER NOT NULL,

    CONSTRAINT "data_import_history_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "data_import_history"
ADD CONSTRAINT "data_import_history_imported_by_fkey"
FOREIGN KEY ("imported_by") REFERENCES "users"("id")
ON DELETE NO ACTION ON UPDATE NO ACTION;

-- Like every other table: the backend connects as the table owner, the
-- Supabase API roles get nothing.
ALTER TABLE "data_import_history" ENABLE ROW LEVEL SECURITY;

-- Newest first.
CREATE INDEX "idx_data_import_history_imported_at"
ON "data_import_history" ("imported_at" DESC, "id" DESC);

CREATE TRIGGER "data_import_history_no_change"
BEFORE UPDATE OR DELETE ON "data_import_history"
FOR EACH ROW EXECUTE FUNCTION "refuse_history_change"();

CREATE TRIGGER "data_import_history_no_truncate"
BEFORE TRUNCATE ON "data_import_history"
FOR EACH STATEMENT EXECUTE FUNCTION "refuse_history_change"();

COMMIT;
