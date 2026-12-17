-- Read-only rows enforced by the database itself:
-- even a hand-written SQL query can neither update nor delete
--   - an audit log entry (ADM-02: "the log cannot be modified");
--   - a recorded pickup (RG-7: "neither modifiable nor deletable").

CREATE OR REPLACE FUNCTION forbid_changes() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Table % is read-only: updates and deletes are not allowed.', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_logs_read_only
  BEFORE UPDATE OR DELETE ON "audit_logs"
  FOR EACH ROW EXECUTE FUNCTION forbid_changes();

CREATE TRIGGER pickups_read_only
  BEFORE UPDATE OR DELETE ON "pickups"
  FOR EACH ROW EXECUTE FUNCTION forbid_changes();
