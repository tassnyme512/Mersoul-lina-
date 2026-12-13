-- CreateEnum
CREATE TYPE "Role" AS ENUM ('SUPER_ADMIN', 'MANAGER', 'RECEPTIONNISTE');

-- CreateEnum
CREATE TYPE "TypeContrat" AS ENUM ('BUREAU_PRIVE', 'OPEN_SPACE', 'DOMICILIATION');

-- CreateEnum
CREATE TYPE "TypeCourrier" AS ENUM ('LETTRE', 'COLIS', 'RECOMMANDE', 'CADEAU', 'DOCUMENT_CONFIDENTIEL');

-- CreateEnum
CREATE TYPE "StatutCourrier" AS ENUM ('RECU', 'NOTIFIE', 'RELANCE', 'RETIRE', 'A_RETOURNER', 'RETOURNE');

-- CreateEnum
CREATE TYPE "Priorite" AS ENUM ('NORMALE', 'URGENTE');

-- CreateEnum
CREATE TYPE "Confidentialite" AS ENUM ('STANDARD', 'CONFIDENTIEL');

-- CreateEnum
CREATE TYPE "Canal" AS ENUM ('EMAIL', 'IN_APP', 'SMS', 'WHATSAPP');

-- CreateEnum
CREATE TYPE "TypeNotification" AS ENUM ('ARRIVEE', 'RELANCE_1', 'RELANCE_2', 'ALERTE_MANAGER', 'CONFIRMATION_RETRAIT');

-- CreateEnum
CREATE TYPE "StatutEnvoi" AS ENUM ('EN_ATTENTE', 'ENVOYE', 'ECHEC');

-- CreateEnum
CREATE TYPE "StatutSortant" AS ENUM ('PREPARE', 'ENVOYE', 'LIVRE');

-- CreateEnum
CREATE TYPE "TypeIncident" AS ENUM ('ENDOMMAGE', 'PERDU', 'ERREUR_DESTINATAIRE', 'AUTRE');

-- CreateEnum
CREATE TYPE "TypePiece" AS ENUM ('CIN', 'PASSEPORT', 'PERMIS', 'CARTE_SEJOUR', 'AUTRE');

-- CreateTable
CREATE TABLE "sites" (
    "id" TEXT NOT NULL,
    "code" VARCHAR(10) NOT NULL,
    "nom" TEXT NOT NULL,
    "adresse" TEXT NOT NULL,
    "ville" TEXT NOT NULL,
    "telephone" TEXT,
    "horairesRetrait" TEXT,
    "creeLe" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "sites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parametres_site" (
    "id" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "delaiRelance1" INTEGER NOT NULL DEFAULT 3,
    "delaiRelance2" INTEGER NOT NULL DEFAULT 7,
    "delaiAlerteManager" INTEGER NOT NULL DEFAULT 10,
    "delaiRetour" INTEGER NOT NULL DEFAULT 15,

    CONSTRAINT "parametres_site_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "societes" (
    "id" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "raisonSociale" TEXT NOT NULL,
    "matriculeFiscal" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "telephone" TEXT,
    "numeroBureau" TEXT,
    "typeContrat" "TypeContrat" NOT NULL,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "creeLe" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "societes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "membres" (
    "id" TEXT NOT NULL,
    "societeId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "prenom" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "telephone" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "creeLe" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "membres_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "utilisateurs" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "prenom" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "motDePasse" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "creeLe" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "utilisateurs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "emplacements" (
    "id" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "capacite" INTEGER NOT NULL,
    "actif" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "emplacements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transporteurs" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "urlSuivi" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "transporteurs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "courriers_entrants" (
    "id" TEXT NOT NULL,
    "numeroInterne" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "dateReception" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "type" "TypeCourrier" NOT NULL,
    "numeroTracking" TEXT,
    "expediteur" TEXT,
    "description" TEXT,
    "priorite" "Priorite" NOT NULL DEFAULT 'NORMALE',
    "confidentialite" "Confidentialite" NOT NULL DEFAULT 'STANDARD',
    "statut" "StatutCourrier" NOT NULL DEFAULT 'RECU',
    "societeId" TEXT NOT NULL,
    "membreId" TEXT,
    "emplacementId" TEXT NOT NULL,
    "transporteurId" TEXT,
    "enregistreParId" TEXT NOT NULL,
    "retraitId" TEXT,
    "modifieLe" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "courriers_entrants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "photos" (
    "id" TEXT NOT NULL,
    "courrierId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "dateCapture" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "photos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "codes_retrait" (
    "id" TEXT NOT NULL,
    "courrierId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "utilise" BOOLEAN NOT NULL DEFAULT false,
    "dateUtilisation" TIMESTAMPTZ(3),
    "creeLe" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "codes_retrait_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "courrierId" TEXT,
    "destinataireEmail" TEXT NOT NULL,
    "canal" "Canal" NOT NULL,
    "type" "TypeNotification" NOT NULL,
    "statutEnvoi" "StatutEnvoi" NOT NULL DEFAULT 'EN_ATTENTE',
    "erreur" TEXT,
    "dateEnvoi" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "retraits" (
    "id" TEXT NOT NULL,
    "dateHeure" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "adresseIP" TEXT NOT NULL,
    "signatureUrl" TEXT NOT NULL,
    "typePiece" "TypePiece" NOT NULL,
    "pieceDerniersCaracteres" VARCHAR(4) NOT NULL,
    "nomRetirant" TEXT NOT NULL,
    "estMandataire" BOOLEAN NOT NULL DEFAULT false,
    "membreId" TEXT,
    "agentId" TEXT NOT NULL,

    CONSTRAINT "retraits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "incidents" (
    "id" TEXT NOT NULL,
    "courrierId" TEXT NOT NULL,
    "type" "TypeIncident" NOT NULL,
    "description" TEXT NOT NULL,
    "dateDeclaration" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "declareParId" TEXT NOT NULL,

    CONSTRAINT "incidents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "courriers_sortants" (
    "id" TEXT NOT NULL,
    "numeroInterne" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "societeId" TEXT NOT NULL,
    "destinataire" TEXT NOT NULL,
    "adresse" TEXT NOT NULL,
    "numeroTracking" TEXT,
    "statut" "StatutSortant" NOT NULL DEFAULT 'PREPARE',
    "dateEnvoi" TIMESTAMPTZ(3),
    "scanUrl" TEXT,
    "preuveDepotUrl" TEXT,
    "transporteurId" TEXT,
    "enregistreParId" TEXT NOT NULL,
    "creeLe" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "courriers_sortants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "journal_audit" (
    "id" TEXT NOT NULL,
    "utilisateurId" TEXT,
    "siteId" TEXT,
    "action" TEXT NOT NULL,
    "entite" TEXT NOT NULL,
    "entiteId" TEXT,
    "valeursAvant" JSONB,
    "valeursApres" JSONB,
    "adresseIP" TEXT,
    "dateHeure" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "journal_audit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_SiteToUtilisateur" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_SiteToUtilisateur_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "sites_code_key" ON "sites"("code");

-- CreateIndex
CREATE UNIQUE INDEX "parametres_site_siteId_key" ON "parametres_site"("siteId");

-- CreateIndex
CREATE UNIQUE INDEX "societes_matriculeFiscal_key" ON "societes"("matriculeFiscal");

-- CreateIndex
CREATE INDEX "societes_siteId_idx" ON "societes"("siteId");

-- CreateIndex
CREATE INDEX "societes_raisonSociale_idx" ON "societes"("raisonSociale");

-- CreateIndex
CREATE INDEX "membres_nom_prenom_idx" ON "membres"("nom", "prenom");

-- CreateIndex
CREATE UNIQUE INDEX "membres_societeId_email_key" ON "membres"("societeId", "email");

-- CreateIndex
CREATE UNIQUE INDEX "utilisateurs_email_key" ON "utilisateurs"("email");

-- CreateIndex
CREATE UNIQUE INDEX "emplacements_siteId_code_key" ON "emplacements"("siteId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "transporteurs_nom_key" ON "transporteurs"("nom");

-- CreateIndex
CREATE UNIQUE INDEX "courriers_entrants_numeroInterne_key" ON "courriers_entrants"("numeroInterne");

-- CreateIndex
CREATE INDEX "courriers_entrants_siteId_statut_idx" ON "courriers_entrants"("siteId", "statut");

-- CreateIndex
CREATE INDEX "courriers_entrants_siteId_dateReception_idx" ON "courriers_entrants"("siteId", "dateReception");

-- CreateIndex
CREATE INDEX "courriers_entrants_societeId_idx" ON "courriers_entrants"("societeId");

-- CreateIndex
CREATE UNIQUE INDEX "codes_retrait_courrierId_key" ON "codes_retrait"("courrierId");

-- CreateIndex
CREATE UNIQUE INDEX "codes_retrait_token_key" ON "codes_retrait"("token");

-- CreateIndex
CREATE INDEX "notifications_courrierId_idx" ON "notifications"("courrierId");

-- CreateIndex
CREATE UNIQUE INDEX "courriers_sortants_numeroInterne_key" ON "courriers_sortants"("numeroInterne");

-- CreateIndex
CREATE INDEX "courriers_sortants_siteId_idx" ON "courriers_sortants"("siteId");

-- CreateIndex
CREATE INDEX "journal_audit_entite_entiteId_idx" ON "journal_audit"("entite", "entiteId");

-- CreateIndex
CREATE INDEX "journal_audit_siteId_dateHeure_idx" ON "journal_audit"("siteId", "dateHeure");

-- CreateIndex
CREATE INDEX "_SiteToUtilisateur_B_index" ON "_SiteToUtilisateur"("B");

-- AddForeignKey
ALTER TABLE "parametres_site" ADD CONSTRAINT "parametres_site_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "sites"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "societes" ADD CONSTRAINT "societes_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "sites"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membres" ADD CONSTRAINT "membres_societeId_fkey" FOREIGN KEY ("societeId") REFERENCES "societes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "emplacements" ADD CONSTRAINT "emplacements_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "sites"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "courriers_entrants" ADD CONSTRAINT "courriers_entrants_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "sites"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "courriers_entrants" ADD CONSTRAINT "courriers_entrants_societeId_fkey" FOREIGN KEY ("societeId") REFERENCES "societes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "courriers_entrants" ADD CONSTRAINT "courriers_entrants_membreId_fkey" FOREIGN KEY ("membreId") REFERENCES "membres"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "courriers_entrants" ADD CONSTRAINT "courriers_entrants_emplacementId_fkey" FOREIGN KEY ("emplacementId") REFERENCES "emplacements"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "courriers_entrants" ADD CONSTRAINT "courriers_entrants_transporteurId_fkey" FOREIGN KEY ("transporteurId") REFERENCES "transporteurs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "courriers_entrants" ADD CONSTRAINT "courriers_entrants_enregistreParId_fkey" FOREIGN KEY ("enregistreParId") REFERENCES "utilisateurs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "courriers_entrants" ADD CONSTRAINT "courriers_entrants_retraitId_fkey" FOREIGN KEY ("retraitId") REFERENCES "retraits"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photos" ADD CONSTRAINT "photos_courrierId_fkey" FOREIGN KEY ("courrierId") REFERENCES "courriers_entrants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "codes_retrait" ADD CONSTRAINT "codes_retrait_courrierId_fkey" FOREIGN KEY ("courrierId") REFERENCES "courriers_entrants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_courrierId_fkey" FOREIGN KEY ("courrierId") REFERENCES "courriers_entrants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retraits" ADD CONSTRAINT "retraits_membreId_fkey" FOREIGN KEY ("membreId") REFERENCES "membres"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retraits" ADD CONSTRAINT "retraits_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "utilisateurs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_courrierId_fkey" FOREIGN KEY ("courrierId") REFERENCES "courriers_entrants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_declareParId_fkey" FOREIGN KEY ("declareParId") REFERENCES "utilisateurs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "courriers_sortants" ADD CONSTRAINT "courriers_sortants_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "sites"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "courriers_sortants" ADD CONSTRAINT "courriers_sortants_societeId_fkey" FOREIGN KEY ("societeId") REFERENCES "societes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "courriers_sortants" ADD CONSTRAINT "courriers_sortants_transporteurId_fkey" FOREIGN KEY ("transporteurId") REFERENCES "transporteurs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "courriers_sortants" ADD CONSTRAINT "courriers_sortants_enregistreParId_fkey" FOREIGN KEY ("enregistreParId") REFERENCES "utilisateurs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_audit" ADD CONSTRAINT "journal_audit_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "utilisateurs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_audit" ADD CONSTRAINT "journal_audit_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "sites"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_SiteToUtilisateur" ADD CONSTRAINT "_SiteToUtilisateur_A_fkey" FOREIGN KEY ("A") REFERENCES "sites"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_SiteToUtilisateur" ADD CONSTRAINT "_SiteToUtilisateur_B_fkey" FOREIGN KEY ("B") REFERENCES "utilisateurs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
