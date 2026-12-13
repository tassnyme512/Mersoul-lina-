'use client';

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { trouverCourrier } from '@/services/courriersService';
import { membresDeLaSociete, type Membre } from '@/services/referentielsService';
import {
  courrierParNumero,
  courriersARemettre,
  enregistrerRemise,
  type CourrierARemettre,
} from '@/services/retraitsService';
import type { TypePiece } from '@/shared/constants/enums';
import { TYPE_PIECE_LABELS } from '@/shared/constants/labels';
import { Icone } from '@/shared/icones/Icone';
import {
  Alerte,
  APPARENCE_TYPE,
  Bouton,
  Champ,
  ControleSegmente,
  EnTetePage,
  IconeTypeCourrier,
  Panneau,
  Puce,
} from '@/shared/ui';
import { EtapesRetrait } from './EtapesRetrait';
import { PadSignature, type PadSignatureRef } from './PadSignature';
import { nomDestinataire } from './PageScan';
import styles from './retraits.module.css';

/** Nombre de « autres courriers » montrés avant le bouton « Voir les autres ». */
const AUTRES_VISIBLES = 6;

const PIECES: TypePiece[] = ['CIN', 'PASSEPORT', 'PERMIS', 'CARTE_SEJOUR', 'AUTRE'];

/**
 * Écran « Remise au comptoir » (RET-02 à RET-07, US-06) :
 * 1. les courriers à remettre (plusieurs possibles pour une même société, une seule signature) ;
 * 2. qui vient les retirer (le destinataire ou un mandataire) ;
 * 3. la pièce d'identité (type + 4 derniers caractères) ;
 * 4. la signature.
 */
export function PageRemise() {
  const parametres = useSearchParams();
  const router = useRouter();
  const idsDemandes = useMemo(
    () => (parametres.get('courriers') ?? '').split(',').filter(Boolean),
    [parametres],
  );
  const idsQr = useMemo(
    () => new Set((parametres.get('qr') ?? '').split(',').filter(Boolean)),
    [parametres],
  );

  const [candidats, setCandidats] = useState<CourrierARemettre[] | null>(null);
  const [selection, setSelection] = useState<string[]>([]);
  const [membres, setMembres] = useState<Membre[]>([]);
  const [tousLesAutres, setTousLesAutres] = useState(false);
  const [erreurChargement, setErreurChargement] = useState<string | null>(null);

  const [mode, setMode] = useState<'DESTINATAIRE' | 'MANDATAIRE'>('DESTINATAIRE');
  const [membreId, setMembreId] = useState<string | null>(null);
  const [nomMandataire, setNomMandataire] = useState('');
  const [typePiece, setTypePiece] = useState<TypePiece>('CIN');
  const [caracteres, setCaracteres] = useState(['', '', '', '']);
  const [signee, setSignee] = useState(false);
  const signature = useRef<PadSignatureRef>(null);
  const cases = useRef<(HTMLInputElement | null)[]>([]);

  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  // Chargement : le premier courrier donne la société ; on propose ses autres courriers en attente.
  useEffect(() => {
    if (idsDemandes.length === 0) return;
    let annule = false;
    (async () => {
      try {
        // Les courriers demandés, vérifiés un par un (le serveur dit pourquoi l'un d'eux ne peut pas être remis).
        const demandes = await Promise.all(
          idsDemandes.map(async (id) =>
            courrierParNumero((await trouverCourrier(id)).numeroInterne),
          ),
        );
        const premier = demandes[0];
        const [enAttente, page] = await Promise.all([
          courriersARemettre({ siteId: premier.siteId, societeId: premier.societe.id }),
          membresDeLaSociete(premier.societe.id),
        ]);
        if (annule) return;
        if (demandes.some((c) => c.societe.id !== premier.societe.id)) {
          setErreurChargement('Une remise ne concerne qu’une seule société.');
          return;
        }
        setCandidats([...demandes, ...enAttente.filter((c) => !idsDemandes.includes(c.id))]);
        setSelection(demandes.map((c) => c.id));
        setMembres(page.elements);
        setMembreId(premier.membre?.id ?? page.elements[0]?.id ?? null);
      } catch (e) {
        if (!annule) setErreurChargement(e instanceof Error ? e.message : 'Chargement impossible.');
      }
    })();
    return () => {
      annule = true;
    };
  }, [idsDemandes]);

  const selectionnes = (candidats ?? []).filter((c) => selection.includes(c.id));
  const autres = (candidats ?? []).filter((c) => !selection.includes(c.id));
  const confidentiel = selectionnes.some((c) => c.confidentiel);
  const modeEffectif = confidentiel ? 'DESTINATAIRE' : mode;
  const piece = caracteres.join('');

  // RG-5 : un document confidentiel ne peut être remis qu'à son destinataire nommé.
  const confidentielsBloques = selectionnes.filter(
    (c) => c.confidentiel && c.membre && c.membre.id !== membreId,
  );

  const manquant =
    selectionnes.length === 0
      ? 'Choisissez au moins un courrier.'
      : modeEffectif === 'DESTINATAIRE' && !membreId
        ? 'Choisissez la personne qui retire.'
        : modeEffectif === 'MANDATAIRE' && nomMandataire.trim().length < 2
          ? 'Indiquez le nom du mandataire.'
          : confidentielsBloques.length > 0
            ? `Document confidentiel : seul ${nomDestinataire(confidentielsBloques[0])} peut le retirer.`
            : piece.length !== 4
              ? 'Saisissez les 4 derniers caractères de la pièce.'
              : !signee
                ? 'Faites signer la personne qui retire.'
                : null;

  function saisirCaractere(index: number, valeur: string) {
    const propre = valeur.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    // Coller « 4821 » dans la première case remplit les quatre.
    if (propre.length > 1) {
      const suite = propre.slice(0, 4 - index).split('');
      setCaracteres((actuels) =>
        actuels.map((c, i) => (i >= index && i < index + suite.length ? suite[i - index] : c)),
      );
      cases.current[Math.min(index + suite.length, 3)]?.focus();
      return;
    }
    setCaracteres((actuels) => actuels.map((c, i) => (i === index ? propre : c)));
    if (propre && index < 3) cases.current[index + 1]?.focus();
  }

  function toucheCase(index: number, evenement: KeyboardEvent<HTMLInputElement>) {
    if (evenement.key === 'Backspace' && !caracteres[index] && index > 0) {
      cases.current[index - 1]?.focus();
    }
  }

  async function confirmer() {
    const image = signature.current?.image();
    if (manquant || !image) return;
    setEnCours(true);
    setErreur(null);
    try {
      const retrait = await enregistrerRemise({
        courrierIds: selection,
        ...(modeEffectif === 'DESTINATAIRE'
          ? { membreId: membreId ?? undefined }
          : { nomRetirant: nomMandataire.trim() }),
        typePiece,
        pieceDerniersCaracteres: piece,
        signature: image,
      });
      router.replace(`/retraits/preuve/${retrait.id}`);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "La remise n'a pas pu être enregistrée.");
      setEnCours(false);
    }
  }

  if (erreurChargement || idsDemandes.length === 0) {
    return (
      <>
        <EnTetePage titre="Remise au comptoir" />
        <Alerte>{erreurChargement ?? 'Aucun courrier choisi.'}</Alerte>
        <div style={{ marginTop: 16 }}>
          <Link href="/retraits">
            <Bouton>
              <Icone nom="scan" taille={16} />
              Scanner un QR code
            </Bouton>
          </Link>
        </div>
      </>
    );
  }
  if (!candidats) return null;

  const destinataire = selectionnes[0] ? nomDestinataire(selectionnes[0]) : '';
  const etapesFaites = 1 + (piece.length === 4 ? 1 : 0) + (signee ? 1 : 0);

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 20, flexWrap: 'wrap' }}>
        <EnTetePage
          titre="Remise au comptoir"
          sousTitre={`${destinataire} · ${selectionnes[0]?.societe.raisonSociale ?? ''}`}
        />
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 14 }}>
          <Link href="/retraits">
            <Bouton>
              <Icone nom="scan" taille={16} />
              Scanner un autre QR code
            </Bouton>
          </Link>
          <EtapesRetrait faites={etapesFaites} />
        </div>
      </div>

      <div className={styles.grilleRemise}>
        <Panneau>
          <div className={styles.etape}>
            <span className={styles.numero}>1</span>
            <h2>Courriers à remettre</h2>
            {selectionnes.length > 1 && (
              <span className={styles.etapeAide}>Une seule signature pour tous</span>
            )}
          </div>
          <div className={styles.listeCourriers}>
            {selectionnes.map((courrier) => (
              <div key={courrier.id} className={styles.ligneCourrier}>
                <span className={styles.iconeCourrier}>
                  <IconeTypeCourrier type={courrier.type} />
                </span>
                <div>
                  <b>{courrier.numeroInterne}</b>
                  <small>
                    {nomDestinataire(courrier)} · {APPARENCE_TYPE[courrier.type].libelleCourt} ·{' '}
                    {courrier.emplacement.code}
                  </small>
                </div>
                {idsQr.has(courrier.id) ? (
                  <span className={`${styles.badge} ${styles.badgeQr}`}>
                    <Icone nom="scan" taille={13} />
                    QR valide
                  </span>
                ) : (
                  <span className={`${styles.badge} ${styles.badgeNumero}`}>Numéro saisi</span>
                )}
                {selectionnes.length > 1 && (
                  <button
                    type="button"
                    className={styles.retirer}
                    aria-label={`Retirer ${courrier.numeroInterne} de la remise`}
                    onClick={() => setSelection((s) => s.filter((id) => id !== courrier.id))}
                  >
                    <Icone nom="croix" taille={14} />
                  </button>
                )}
              </div>
            ))}
          </div>
          {autres.length > 0 && (
            <>
              <div className={styles.note} style={{ marginTop: 14 }}>
                <Icone nom="plus" taille={15} />
                Autres courriers en attente pour {selectionnes[0]?.societe.raisonSociale} :
              </div>
              <div className={styles.ajouts}>
                {(tousLesAutres ? autres : autres.slice(0, AUTRES_VISIBLES)).map((courrier) => (
                  <Puce key={courrier.id} onClick={() => setSelection((s) => [...s, courrier.id])}>
                    {courrier.numeroInterne} · {nomDestinataire(courrier)}
                  </Puce>
                ))}
                {!tousLesAutres && autres.length > AUTRES_VISIBLES && (
                  <Bouton taille="petite" onClick={() => setTousLesAutres(true)}>
                    Voir les {autres.length - AUTRES_VISIBLES} autres
                  </Bouton>
                )}
              </div>
            </>
          )}
        </Panneau>

        <Panneau>
          <div className={styles.etape}>
            <span className={styles.numero}>3</span>
            <h2>Pièce d&apos;identité</h2>
          </div>
          <div className={styles.champs}>
            <ControleSegmente
              libelle="Type de pièce"
              valeur={typePiece}
              onChange={setTypePiece}
              options={PIECES.map((p) => ({ valeur: p, libelle: TYPE_PIECE_LABELS[p] }))}
            />
            <span className={styles.legende}>Quatre derniers caractères du numéro</span>
            <div
              className={styles.cases}
              role="group"
              aria-label="Quatre derniers caractères du numéro de la pièce"
            >
              {caracteres.map((caractere, index) => (
                <input
                  key={index}
                  ref={(element) => {
                    cases.current[index] = element;
                  }}
                  value={caractere}
                  onChange={(e) => saisirCaractere(index, e.target.value)}
                  onKeyDown={(e) => toucheCase(index, e)}
                  onFocus={(e) => e.target.select()}
                  inputMode="text"
                  autoComplete="off"
                  aria-label={`Caractère ${index + 1} sur 4`}
                />
              ))}
            </div>
            <span className={styles.note}>
              <Icone nom="cadenas" taille={14} />
              On ne garde jamais le numéro complet, ni de copie de la pièce.
            </span>
          </div>
        </Panneau>

        <Panneau>
          <div className={styles.etape}>
            <span className={styles.numero}>2</span>
            <h2>Qui vient les retirer ?</h2>
          </div>
          <div className={styles.champs}>
            <ControleSegmente
              libelle="Qui retire"
              valeur={modeEffectif}
              onChange={setMode}
              options={[
                { valeur: 'DESTINATAIRE', libelle: 'Le destinataire' },
                { valeur: 'MANDATAIRE', libelle: 'Un mandataire', desactive: confidentiel },
              ]}
            />
            {modeEffectif === 'DESTINATAIRE' ? (
              <>
                <span className={styles.legende}>
                  Membre de {selectionnes[0]?.societe.raisonSociale}
                </span>
                <div className={styles.ajouts} style={{ marginTop: 0 }}>
                  {membres.map((membre) => (
                    <Puce
                      key={membre.id}
                      actif={membreId === membre.id}
                      onClick={() => setMembreId(membre.id)}
                    >
                      {membre.prenom} {membre.nom}
                    </Puce>
                  ))}
                </div>
              </>
            ) : (
              <Champ
                libelle="Nom complet du mandataire"
                icone="personne"
                value={nomMandataire}
                onChange={(e) => setNomMandataire(e.target.value)}
                placeholder="Prénom et nom, comme sur la pièce d'identité"
                autoComplete="off"
              />
            )}
            {confidentiel && (
              <span className={styles.note}>
                <Icone nom="cadenas" taille={14} />
                Document confidentiel : seul le destinataire nommé peut le retirer.
              </span>
            )}
          </div>
        </Panneau>

        <Panneau>
          <div className={styles.etape}>
            <span className={styles.numero}>4</span>
            <h2>Signature</h2>
            <span className={styles.etapeAide}>À signer sur l&apos;écran</span>
          </div>
          <PadSignature ref={signature} onChange={setSignee} />
        </Panneau>
      </div>

      {erreur && (
        <div style={{ marginTop: 16 }}>
          <Alerte>{erreur}</Alerte>
        </div>
      )}

      <div className={styles.barreConfirmation}>
        <div>
          <b>
            Confirmer la remise de {selectionnes.length} courrier
            {selectionnes.length > 1 ? 's' : ''}
          </b>
          <small>
            {manquant ??
              "L'heure du serveur, votre adresse IP et votre nom sont enregistrés. Une remise ne peut plus être modifiée."}
          </small>
        </div>
        <button
          type="button"
          className={styles.boutonConfirmer}
          disabled={manquant !== null || enCours}
          onClick={confirmer}
        >
          <Icone nom="coche" taille={16} />
          {enCours ? 'Enregistrement…' : 'Confirmer la remise'}
        </button>
      </div>
    </>
  );
}
