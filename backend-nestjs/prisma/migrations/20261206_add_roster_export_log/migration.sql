BEGIN;

-- Export scope
CREATE TYPE "roster_export_scope_enum" AS ENUM (
    'BATCH',
    'PROGRAM'
);

-- Roster export audit log
CREATE TABLE "roster_export_log" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "exported_by" UUID NOT NULL,
    "scope" "roster_export_scope_enum" NOT NULL,
    "batch_id" UUID,
    "program_id" UUID,
    "trainee_count" INTEGER NOT NULL,
    "included_inactive" BOOLEAN NOT NULL DEFAULT false,
    "exported_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "roster_export_log_pkey"
        PRIMARY KEY ("id"),

    CONSTRAINT "roster_export_log_exported_by_fkey"
        FOREIGN KEY ("exported_by")
        REFERENCES "users"("id")
        ON DELETE NO ACTION
        ON UPDATE NO ACTION,

    CONSTRAINT "roster_export_log_batch_id_fkey"
        FOREIGN KEY ("batch_id")
        REFERENCES "batch"("id")
        ON DELETE NO ACTION
        ON UPDATE NO ACTION,

    CONSTRAINT "roster_export_log_program_id_fkey"
        FOREIGN KEY ("program_id")
        REFERENCES "programs"("id")
        ON DELETE NO ACTION
        ON UPDATE NO ACTION
);

ALTER TABLE "roster_export_log" ENABLE ROW LEVEL SECURITY;

-- Indexes
CREATE INDEX "idx_roster_export_log_exported_by"
    ON "roster_export_log"("exported_by", "exported_at" DESC);

CREATE INDEX "idx_roster_export_log_batch"
    ON "roster_export_log"("batch_id");

CREATE INDEX "idx_roster_export_log_program"
    ON "roster_export_log"("program_id");

-- Prevent modification or deletion of export history
CREATE FUNCTION "prevent_roster_export_log_changes"()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'Roster export logs are append-only and cannot be modified or deleted.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "roster_export_log_no_change"
BEFORE UPDATE OR DELETE ON "roster_export_log"
FOR EACH ROW
EXECUTE FUNCTION "prevent_roster_export_log_changes"();

CREATE TRIGGER "roster_export_log_no_truncate"
BEFORE TRUNCATE ON "roster_export_log"
FOR EACH STATEMENT
EXECUTE FUNCTION "prevent_roster_export_log_changes"();

COMMIT;