-- The clearance history is kept for auditing (decision T-44): the database
-- refuses to change, delete or empty it, as for the setup history (T-22) and
-- the grading history (T-26). "refuse_history_change" comes from
-- 20261201_competency_setup. No app code changes or deletes a history row.

-- All or nothing: if any statement fails, none of the changes stay.
BEGIN;

CREATE TRIGGER "clearance_status_history_no_change"
BEFORE UPDATE OR DELETE ON "clearance_status_history"
FOR EACH ROW EXECUTE FUNCTION "refuse_history_change"();

CREATE TRIGGER "clearance_status_history_no_truncate"
BEFORE TRUNCATE ON "clearance_status_history"
FOR EACH STATEMENT EXECUTE FUNCTION "refuse_history_change"();

COMMIT;
