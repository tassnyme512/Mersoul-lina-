'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Bouton } from '@/shared/ui';
import { Icone } from '@/shared/icones/Icone';
import styles from './retraits.module.css';

/** Analyse d'une image toutes les 150 ms : assez rapide pour l'œil, léger pour la tablette. */
const INTERVALLE_MS = 150;

interface ScannerQrProps {
  /** Appelé une fois par QR code lu. Le scanner se met en pause tant que `actif` est faux. */
  onCode: (texte: string) => void;
  actif: boolean;
}

/**
 * Lecture du QR code avec la caméra (RET-01) : webcam du poste ou caméra arrière de la tablette.
 * Les images restent dans le navigateur : rien n'est envoyé au serveur, seul le texte lu est utilisé.
 * La caméra n'est disponible qu'en HTTPS ou sur localhost (règle des navigateurs).
 */
export function ScannerQr({ onCode, actif }: ScannerQrProps) {
  const video = useRef<HTMLVideoElement>(null);
  const flux = useRef<MediaStream | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [etat, setEtat] = useState<'eteinte' | 'demarrage' | 'active' | 'erreur'>('eteinte');
  const [erreur, setErreur] = useState<string | null>(null);
  const onCodeRef = useRef(onCode);
  const actifRef = useRef(actif);

  useEffect(() => {
    onCodeRef.current = onCode;
    actifRef.current = actif;
  }, [onCode, actif]);

  const arreter = useCallback(() => {
    flux.current?.getTracks().forEach((piste) => piste.stop());
    flux.current = null;
  }, []);

  const demarrer = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setEtat('erreur');
      setErreur(
        "La caméra n'est pas disponible ici (il faut HTTPS ou localhost). Saisissez le numéro à droite.",
      );
      return;
    }
    setEtat('demarrage');
    setErreur(null);
    try {
      flux.current = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
        audio: false,
      });
      if (video.current) {
        video.current.srcObject = flux.current;
        await video.current.play();
      }
      setEtat('active');
    } catch {
      setEtat('erreur');
      setErreur(
        'Accès à la caméra refusé ou impossible. Autorisez la caméra, ou saisissez le numéro.',
      );
    }
  }, []);

  // Boucle de lecture : une image de la vidéo → jsQR → texte du QR code.
  useEffect(() => {
    if (etat !== 'active') return;
    const minuteur = setInterval(() => {
      const element = video.current;
      if (!actifRef.current || !element || element.readyState < 2) return;
      const largeur = element.videoWidth;
      const hauteur = element.videoHeight;
      if (!largeur || !hauteur) return;
      canvas.current ??= document.createElement('canvas');
      canvas.current.width = largeur;
      canvas.current.height = hauteur;
      const contexte = canvas.current.getContext('2d', { willReadFrequently: true });
      if (!contexte) return;
      contexte.drawImage(element, 0, 0, largeur, hauteur);
      const image = contexte.getImageData(0, 0, largeur, hauteur);
      const resultat = jsQR(image.data, largeur, hauteur, { inversionAttempts: 'dontInvert' });
      if (resultat?.data) {
        onCodeRef.current(resultat.data);
      }
    }, INTERVALLE_MS);
    return () => clearInterval(minuteur);
  }, [etat]);

  // La caméra s'éteint quand on quitte l'écran.
  useEffect(() => arreter, [arreter]);

  return (
    <div className={styles.camera}>
      <video
        ref={video}
        muted
        playsInline
        aria-label="Image de la caméra"
        hidden={etat !== 'active'}
      />
      <span className={styles.etiquetteCamera}>
        <i />
        {etat === 'active' ? 'Caméra active' : 'Caméra'}
      </span>

      {etat === 'active' ? (
        <div className={styles.viseur} aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
          {actif && <div className={styles.ligneScan} />}
        </div>
      ) : (
        <div className={styles.cameraEteinte}>
          <Icone nom="scan" taille={40} />
          {erreur ?? 'Présentez le QR code reçu par email devant la caméra.'}
          <Bouton variante="primaire" onClick={demarrer} disabled={etat === 'demarrage'}>
            <Icone nom="camera" taille={16} />
            {etat === 'demarrage'
              ? 'Démarrage…'
              : etat === 'erreur'
                ? 'Réessayer'
                : 'Activer la caméra'}
          </Bouton>
        </div>
      )}
    </div>
  );
}
