-- The attendance history is kept for auditing (decision T-42): the database
-- refuses to change, delete or empty it, as for the setup history (T-22), the
-- grading history (T-26) and the clearance history. No app code changes or
-- deletes a history row.
--
-- One change stays allowed. Deleting an empty session (AT-25) makes the
-- database set "session_id" to null on that session's history rows
-- (ON DELETE SET NULL). That update is let through only when it comes from the
-- foreign key action itself (a nested trigger) and changes nothing but
-- "session_id". The batch and the date stay on every row.
--
-- "refuse_history_change" comes from 20261201_competency_setup.

-- All or nothing: if any statement fails, none of the changes stay.
BEGIN;

CREATE FUNCTION "refuse_attendance_history_change"() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
    IF TG_OP = 'UPDATE'
       AND pg_catalog.pg_trigger_depth() > 1
       AND OLD."session_id" IS NOT NULL
       AND NEW."session_id" IS NULL
       AND (pg_catalog.to_jsonb(NEW) - 'session_id') = (pg_catalog.to_jsonb(OLD) - 'session_id')
    THEN
        RETURN NEW;
    END IF;
    RAISE EXCEPTION 'The table % keeps its history: % is not allowed', TG_TABLE_NAME, TG_OP
        USING ERRCODE = 'restrict_violation';
END $$;

CREATE TRIGGER "attendance_history_no_change"
BEFORE UPDATE OR DELETE ON "attendance_history"
FOR EACH ROW EXECUTE FUNCTION "refuse_attendance_history_change"();

CREATE TRIGGER "attendance_history_no_truncate"
BEFORE TRUNCATE ON "attendance_history"
FOR EACH STATEMENT EXECUTE FUNCTION "refuse_history_change"();

COMMIT;
