-- Each site gets its own "Startup Village" company: mail can be addressed to the site team or its manager.
ALTER TABLE "companies" ADD COLUMN "isHost" BOOLEAN NOT NULL DEFAULT false;

INSERT INTO "companies" ("id", "siteId", "companyName", "taxId", "email", "officeNumber", "contractType", "isHost", "updatedAt")
SELECT gen_random_uuid(), s."id", 'Startup Village', 'SV-' || s."code", 'contact@startupvillage.tn', 'Accueil', 'PRIVATE_OFFICE', true, CURRENT_TIMESTAMP
FROM "sites" s
WHERE NOT EXISTS (SELECT 1 FROM "companies" c WHERE c."siteId" = s."id" AND c."isHost");
