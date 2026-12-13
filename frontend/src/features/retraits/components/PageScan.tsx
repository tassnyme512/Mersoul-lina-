'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  courrierParCode,
  courrierParNumero,
  courriersARemettre,
  FORMAT_NUMERO,
  type CourrierARemettre,
} from '@/services/retraitsService';
import { useAuth } from '@/shared/auth/AuthProvider';
import { useSite } from '@/shared/auth/SiteProvider';
import { Icone } from '@/shared/icones/Icone';
import { Avatar, Bouton, Champ, EnTetePage, IconeTypeCourrier, Panneau } from '@/shared/ui';
import { EtapesRetrait } from './EtapesRetrait';
import { ScannerQr } from './ScannerQr';
import styles from './retraits.module.css';

interface Trouve {
  courrier: CourrierARemettre;
  parQr: boolean;
}

/** Nom affiché du destinataire : le membre, ou la société pour un courrier adressé à toute la société. */
export function nomDestinataire(courrier: CourrierARemettre) {
  return courrier.membre
    ? `${courrier.membre.prenom} ${courrier.membre.nom}`
    : courrier.societe.raisonSociale;
}

/** Adresse de l'écran de remise pour ce courrier. */
function adresseRemise(courrier: CourrierARemettre, parQr: boolean) {
  const parametres = new URLSearchParams({ courriers: courrier.id });
  if (parQr) parametres.set('qr', courrier.id);
  return `/retraits/remise?${parametres.toString()}`;
}

/**
 * Écran « Scanner le QR code » (RET-01, US-05) : caméra, ou saisie du numéro interne.
 * Le champ de saisie accepte aussi le texte d'une douchette 2D qui lit le QR code sur le téléphone.
 */
export function PageScan() {
  const { utilisateur } = useAuth();
  const { siteSelectionne } = useSite();
  const router = useRouter();
  const site = utilisateur?.sites.find((s) => s.id === siteSelectionne);

  const [trouve, setTrouve] = useState<Trouve | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [recherche, setRecherche] = useState(false);
  const [saisie, setSaisie] = useState('');
  const [attendus, setAttendus] = useState<CourrierARemettre[] | null>(null);
  const dernierCode = useRef<string | null>(null);

  useEffect(() => {
    if (!site) return;
    courriersARemettre({ siteId: site.id })
      .then(setAttendus)
      .catch(() => setAttendus([]));
  }, [site]);

  const chercher = useCallback(async (texte: string, parQr: boolean) => {
    setRecherche(true);
    setErreur(null);
    try {
      const courrier = parQr ? await courrierParCode(texte) : await courrierParNumero(texte);
      setTrouve({ courrier, parQr });
    } catch (e) {
      setTrouve(null);
      setErreur(e instanceof Error ? e.message : 'Recherche impossible.');
    } finally {
      setRecherche(false);
    }
  }, []);

  // Un même QR code reste devant la caméra plusieurs images de suite : on ne le cherche qu'une fois.
  const surCode = useCallback(
    (texte: string) => {
      if (texte === dernierCode.current) return;
      dernierCode.current = texte;
      void chercher(texte, !FORMAT_NUMERO.test(texte));
    },
    [chercher],
  );

  function soumettre(evenement: FormEvent) {
    evenement.preventDefault();
    const texte = saisie.trim();
    if (!texte) return;
    dernierCode.current = null;
    // Un numéro TUN-AAAAMMJJ-NNNN, ou le texte d'un QR code tapé par une douchette.
    void chercher(texte, !FORMAT_NUMERO.test(texte));
  }

  function recommencer() {
    setTrouve(null);
    setErreur(null);
    dernierCode.current = null;
  }

  if (!site) {
    return (
      <>
        <EnTetePage titre="Scanner le QR code" />
        <Panneau>Choisissez d&apos;abord un site dans la barre de navigation.</Panneau>
      </>
    );
  }

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 20, flexWrap: 'wrap' }}>
        <EnTetePage
          titre="Scanner le QR code"
          sousTitre={`Tablette de l'accueil · site ${site.nom.replace(/^Startup Village\s+/i, '')}`}
        />
        <EtapesRetrait faites={trouve ? 1 : 0} />
      </div>

      <div className={styles.grilleScan}>
        <section className={styles.cadreCamera} aria-label="Scanner">
          <ScannerQr onCode={surCode} actif={!trouve && !recherche} />

          <div className={styles.resultatScan} aria-live="polite">
            {trouve ? (
              <>
                <span className={styles.pastilleOk}>
                  <Icone nom="coche" taille={20} epaisseur={2.4} />
                </span>
                <div>
                  <small>
                    {trouve.courrier.numeroInterne} · {trouve.courrier.emplacement.code}
                    {trouve.courrier.confidentiel ? ' · confidentiel' : ''}
                  </small>
                  <b>
                    {nomDestinataire(trouve.courrier)}
                    {trouve.courrier.membre ? ` · ${trouve.courrier.societe.raisonSociale}` : ''}
                  </b>
                </div>
                <div className={styles.action} style={{ display: 'flex', gap: 8 }}>
                  <Bouton onClick={recommencer}>Annuler</Bouton>
                  <Bouton
                    variante="primaire"
                    autoFocus
                    onClick={() => router.push(adresseRemise(trouve.courrier, trouve.parQr))}
                  >
                    Continuer
                    <Icone nom="flecheDroite" taille={16} />
                  </Bouton>
                </div>
              </>
            ) : erreur ? (
              <>
                <span className={styles.pastilleKo}>
                  <Icone nom="croix" taille={18} epaisseur={2.4} />
                </span>
                <div role="alert">
                  <b style={{ fontSize: 15 }}>{erreur}</b>
                </div>
                <div className={styles.action}>
                  <Bouton onClick={recommencer}>Scanner un autre code</Bouton>
                </div>
              </>
            ) : (
              <span className={styles.attente}>
                {recherche ? 'Recherche du courrier…' : 'En attente d’un QR code…'}
              </span>
            )}
          </div>
        </section>

        <div className={styles.colonne}>
          <Panneau as="form" className={styles.carteLaterale} onSubmit={soumettre}>
            <span className={styles.legende}>Pas de QR ? Saisir le numéro</span>
            <div className={styles.saisieNumero}>
              <Champ
                libelle="Numéro du courrier"
                aria-label="Numéro du courrier ou code du QR"
                placeholder={`${site.code}-AAAAMMJJ-0001`}
                value={saisie}
                onChange={(e) => setSaisie(e.target.value)}
                autoComplete="off"
                style={{ textTransform: 'uppercase' }}
              />
              <button
                type="submit"
                className={styles.boutonCarre}
                aria-label="Rechercher"
                disabled={!saisie.trim() || recherche}
                style={{ alignSelf: 'flex-end', height: 52 }}
              >
                <Icone nom="flecheDroite" />
              </button>
            </div>
          </Panneau>

          <Panneau className={styles.carteLaterale}>
            <span className={styles.legende}>En attente de retrait</span>
            {attendus === null ? null : attendus.length === 0 ? (
              <span className={styles.vide}>Aucun courrier en attente sur ce site.</span>
            ) : (
              attendus.slice(0, 6).map((courrier) => (
                <button
                  key={courrier.id}
                  type="button"
                  className={styles.attendu}
                  onClick={() => {
                    setErreur(null);
                    setTrouve({ courrier, parQr: false });
                  }}
                >
                  {courrier.membre ? (
                    <Avatar prenom={courrier.membre.prenom} nom={courrier.membre.nom} />
                  ) : (
                    <IconeTypeCourrier type={courrier.type} />
                  )}
                  <span>
                    {nomDestinataire(courrier)}
                    <small>
                      {courrier.numeroInterne} · {courrier.societe.raisonSociale}
                    </small>
                  </span>
                  <span className={styles.emplacement}>
                    <Icone nom="epingle" taille={12} />
                    {courrier.emplacement.code}
                  </span>
                </button>
              ))
            )}
          </Panneau>
        </div>
      </div>
    </>
  );
}
