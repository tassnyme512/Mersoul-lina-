'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  enregistrerCourrier,
  envoyerPhotos,
  validerCourrier,
  type Courrier,
} from '@/services/courriersService';
import {
  emplacementsDuSite,
  listerTransporteurs,
  type Emplacement,
  type Membre,
  type Societe,
  type Transporteur,
} from '@/services/referentielsService';
import { useAuth } from '@/shared/auth/AuthProvider';
import { useSite } from '@/shared/auth/SiteProvider';
import type { Confidentialite, Priorite, TypeCourrier } from '@/shared/constants/enums';
import { Icone } from '@/shared/icones/Icone';
import { APPARENCE_TYPE, Bouton, EnTetePage, Panneau } from '@/shared/ui';
import { ChoixDestinataire } from './ChoixDestinataire';
import { ChoixEmplacement } from './ChoixEmplacement';
import { ChoixPhotos } from './ChoixPhotos';
import { ChoixTransporteur, DEPOSE_A_LA_MAIN } from './ChoixTransporteur';
import { ChoixType } from './ChoixType';
import { Recapitulatif } from './Recapitulatif';
import styles from './reception.module.css';

/**
 * Écran « Nouveau courrier » (REC-01 à REC-09, US-02, US-03).
 * Au clic sur « Valider et notifier » :
 *   1. le courrier est enregistré (statut RECU, numéro interne attribué par le serveur) ;
 *   2. les photos sont envoyées ;
 *   3. le courrier est validé (statut NOTIFIE, QR code créé, email d'arrivée en file d'envoi).
 * Si une étape échoue, un nouveau clic reprend là où on s'est arrêté (le courrier n'est pas créé deux fois).
 */
export function PageNouveauCourrier() {
  const { utilisateur } = useAuth();
  const { siteSelectionne } = useSite();
  const site = utilisateur?.sites.find((s) => s.id === siteSelectionne) ?? null;

  const [type, setType] = useState<TypeCourrier | null>(null);
  const [priorite, setPriorite] = useState<Priorite>('NORMALE');
  const [confidentialite, setConfidentialite] = useState<Confidentialite>('STANDARD');
  const [transporteurId, setTransporteurId] = useState<string | null>(null);
  const [numeroTracking, setNumeroTracking] = useState('');
  const [expediteur, setExpediteur] = useState('');
  const [description, setDescription] = useState('');
  const [societe, setSociete] = useState<Societe | null>(null);
  const [membre, setMembre] = useState<Membre | null>(null);
  const [photos, setPhotos] = useState<File[]>([]);
  const [emplacementId, setEmplacementId] = useState<string | null>(null);

  const [transporteurs, setTransporteurs] = useState<Transporteur[]>([]);
  const [emplacements, setEmplacements] = useState<Emplacement[]>([]);
  const [enCours, setEnCours] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [brouillon, setBrouillon] = useState<Courrier | null>(null);
  const [termine, setTermine] = useState<Courrier | null>(null);

  useEffect(() => {
    listerTransporteurs()
      .then(setTransporteurs)
      .catch(() => setTransporteurs([]));
  }, []);

  useEffect(() => {
    if (!site) return;
    emplacementsDuSite(site.id)
      .then(setEmplacements)
      .catch(() => setEmplacements([]));
  }, [site, termine]);

  if (!site) {
    return (
      <>
        <EnTetePage titre="Nouveau courrier" />
        <Panneau style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <Icone nom="immeuble" couleur="var(--ml-indigo)" />
          Choisissez d&apos;abord un site dans la barre de navigation (Tunis ou La Charguia).
        </Panneau>
      </>
    );
  }

  const confidentiel = type === 'DOCUMENT_CONFIDENTIEL' || confidentialite === 'CONFIDENTIEL';
  const suiviObligatoire = type === 'RECOMMANDE';
  const manquant = !type
    ? "Choisissez le type d'envoi."
    : suiviObligatoire && !numeroTracking.trim()
      ? 'Un recommandé exige un numéro de suivi.'
      : !societe
        ? 'Choisissez la société destinataire.'
        : !emplacementId
          ? "Choisissez l'emplacement de rangement."
          : null;

  const transporteur = transporteurs.find((t) => t.id === transporteurId);
  const emplacement = emplacements.find((e) => e.id === emplacementId);
  const lignes = [
    {
      libelle: 'Type',
      valeur: type
        ? `${APPARENCE_TYPE[type].libelleCourt} · ${priorite === 'URGENTE' ? 'urgente' : 'normale'}`
        : '—',
    },
    {
      libelle: 'Transporteur',
      valeur: transporteurId === DEPOSE_A_LA_MAIN ? 'Déposé à la main' : (transporteur?.nom ?? '—'),
    },
    {
      libelle: 'Pour',
      valeur: membre ? `${membre.prenom} ${membre.nom}` : societe ? 'Toute la société' : '—',
    },
    { libelle: 'Société', valeur: societe?.raisonSociale ?? '—' },
    { libelle: 'Photos', valeur: confidentiel ? 'Aucune (confidentiel)' : String(photos.length) },
    { libelle: 'Emplacement', valeur: emplacement?.code ?? '—' },
  ];
  const destinataire = membre ? membre.prenom : (societe?.raisonSociale ?? 'Le destinataire');
  const aide = confidentiel
    ? `${destinataire} reçoit un email avec son QR code de retrait, sans photo ni description.`
    : `${destinataire} reçoit un email avec la photo et son QR code de retrait.`;

  async function valider() {
    if (manquant || !type || !societe || !emplacementId || !site) return;
    setErreur(null);
    try {
      let courrier = brouillon;
      if (!courrier) {
        setEnCours('Enregistrement…');
        courrier = await enregistrerCourrier({
          siteId: site.id,
          type,
          priorite,
          confidentialite,
          transporteurId:
            transporteurId && transporteurId !== DEPOSE_A_LA_MAIN ? transporteurId : undefined,
          numeroTracking: numeroTracking.trim() || undefined,
          expediteur: expediteur.trim() || undefined,
          description: confidentiel ? undefined : description.trim() || undefined,
          societeId: societe.id,
          membreId: membre?.id,
          emplacementId,
        });
        setBrouillon(courrier);
      }
      if (!confidentiel && photos.length > 0 && courrier.photos.length === 0) {
        setEnCours('Envoi des photos…');
        courrier = await envoyerPhotos(courrier.id, photos);
        setBrouillon(courrier);
      }
      setEnCours('Validation…');
      setTermine(await validerCourrier(courrier.id));
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "L'enregistrement a échoué.");
    } finally {
      setEnCours(null);
    }
  }

  function recommencer() {
    setType(null);
    setPriorite('NORMALE');
    setConfidentialite('STANDARD');
    setTransporteurId(null);
    setNumeroTracking('');
    setExpediteur('');
    setDescription('');
    setSociete(null);
    setMembre(null);
    setPhotos([]);
    setEmplacementId(null);
    setBrouillon(null);
    setTermine(null);
    setErreur(null);
  }

  if (termine) {
    return (
      <>
        <EnTetePage
          titre="Courrier enregistré"
          sousTitre="Le destinataire va recevoir son email de notification."
        />
        <Panneau className={styles.succes}>
          <span className={styles.legende}>Numéro interne</span>
          <span className={styles.succesNumero}>{termine.numeroInterne}</span>
          <span>
            {APPARENCE_TYPE[termine.type].libelleCourt} pour{' '}
            <b>
              {termine.membre
                ? `${termine.membre.prenom} ${termine.membre.nom}`
                : termine.societe.raisonSociale}
            </b>
            , rangé en <b>{termine.emplacement.code}</b>.
          </span>
          <div className={styles.actions}>
            <Bouton variante="primaire" onClick={recommencer}>
              <Icone nom="plus" />
              Enregistrer un autre courrier
            </Bouton>
            <Link href={`/courriers/${termine.id}`}>
              <Bouton>Voir le courrier</Bouton>
            </Link>
          </div>
        </Panneau>
      </>
    );
  }

  // Une fois le courrier enregistré (après une erreur de photo ou de validation), on ne peut plus changer ses données.
  const verrouille = brouillon !== null;

  return (
    <>
      <EnTetePage
        titre="Nouveau courrier"
        sousTitre={`Cinq étapes, une seule page · site de ${site.nom.replace(/^Startup Village\s+/i, '')}`}
      />
      <div className={styles.grille}>
        <fieldset
          disabled={verrouille || enCours !== null}
          className={styles.colonne}
          style={{ border: 0, padding: 0, margin: 0 }}
        >
          <ChoixType
            type={type}
            priorite={priorite}
            confidentialite={confidentialite}
            onType={(valeur) => {
              setType(valeur);
              if (valeur === 'DOCUMENT_CONFIDENTIEL') setConfidentialite('CONFIDENTIEL');
            }}
            onPriorite={setPriorite}
            onConfidentialite={setConfidentialite}
          />
          <ChoixTransporteur
            transporteurs={transporteurs}
            transporteurId={transporteurId}
            numeroTracking={numeroTracking}
            suiviObligatoire={suiviObligatoire}
            expediteur={expediteur}
            description={description}
            confidentiel={confidentiel}
            onExpediteur={setExpediteur}
            onDescription={setDescription}
            onTransporteur={setTransporteurId}
            onNumeroTracking={setNumeroTracking}
          />
          <ChoixDestinataire
            siteId={site.id}
            societe={societe}
            membreId={membre?.id ?? null}
            onSociete={setSociete}
            onMembre={setMembre}
          />
          <ChoixPhotos photos={photos} confidentiel={confidentiel} onChange={setPhotos} />
          <ChoixEmplacement
            emplacements={emplacements}
            emplacementId={emplacementId}
            onChange={setEmplacementId}
          />
        </fieldset>

        <Recapitulatif
          codeSite={site.code}
          lignes={lignes}
          pret={manquant === null}
          manquant={verrouille ? null : manquant}
          enCours={enCours}
          erreur={erreur}
          aide={aide}
          onValider={valider}
        />
      </div>
    </>
  );
}
