-- « Garder N jours de plus » : date avant laquelle le retour à l'expéditeur n'est plus proposé.
ALTER TABLE "courriers_entrants" ADD COLUMN "retourReporteAu" TIMESTAMPTZ(3);
