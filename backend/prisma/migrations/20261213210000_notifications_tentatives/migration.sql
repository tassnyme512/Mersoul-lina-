-- Nombre d'essais d'envoi d'une notification (nouvel essai automatique après un échec).
ALTER TABLE "notifications" ADD COLUMN "tentatives" INTEGER NOT NULL DEFAULT 0;
