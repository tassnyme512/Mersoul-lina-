-- Lecture seule garantie par la base de données elle-même :
-- même une requête SQL écrite à la main ne peut ni modifier ni supprimer
--   - une ligne du journal d'audit (ADM-02 : "journal non modifiable") ;
--   - un retrait enregistré (RG-7 : "ni modifiable ni supprimable").

CREATE OR REPLACE FUNCTION interdire_modification() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'La table % est en lecture seule : modification et suppression interdites.', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER journal_audit_lecture_seule
  BEFORE UPDATE OR DELETE ON "journal_audit"
  FOR EACH ROW EXECUTE FUNCTION interdire_modification();

CREATE TRIGGER retraits_lecture_seule
  BEFORE UPDATE OR DELETE ON "retraits"
  FOR EACH ROW EXECUTE FUNCTION interdire_modification();
