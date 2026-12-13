'use client';

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type PointerEvent,
} from 'react';
import styles from './retraits.module.css';

export interface PadSignatureRef {
  /** Image PNG de la signature (data URL), ou null si rien n'a été signé. */
  image: () => string | null;
  effacer: () => void;
}

/** En dessous de cette longueur de trait (en pixels), on considère que ce n'est pas une signature. */
const LONGUEUR_MINIMALE = 60;

/**
 * Zone de signature manuscrite (RET-03) : souris, stylet ou doigt (événements « pointer »).
 * Elle est dessinée en haute résolution pour rester nette à l'impression de la preuve.
 */
export const PadSignature = forwardRef<PadSignatureRef, { onChange: (signee: boolean) => void }>(
  function PadSignature({ onChange }, ref) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const dernierPoint = useRef<{ x: number; y: number } | null>(null);
    const longueur = useRef(0);
    const [signee, setSignee] = useState(false);

    // Taille réelle du dessin = taille affichée × densité de l'écran.
    useEffect(() => {
      const element = canvas.current;
      if (!element) return;
      const echelle = window.devicePixelRatio || 1;
      const { width, height } = element.getBoundingClientRect();
      element.width = Math.round(width * echelle);
      element.height = Math.round(height * echelle);
      const contexte = element.getContext('2d');
      if (contexte) {
        contexte.scale(echelle, echelle);
        contexte.lineCap = 'round';
        contexte.lineJoin = 'round';
        contexte.lineWidth = 2.6;
        contexte.strokeStyle = '#14142b';
      }
    }, []);

    function position(evenement: PointerEvent<HTMLCanvasElement>) {
      const rect = evenement.currentTarget.getBoundingClientRect();
      return { x: evenement.clientX - rect.left, y: evenement.clientY - rect.top };
    }

    function commencer(evenement: PointerEvent<HTMLCanvasElement>) {
      evenement.currentTarget.setPointerCapture(evenement.pointerId);
      dernierPoint.current = position(evenement);
    }

    function dessiner(evenement: PointerEvent<HTMLCanvasElement>) {
      const depart = dernierPoint.current;
      const contexte = canvas.current?.getContext('2d');
      if (!depart || !contexte) return;
      const arrivee = position(evenement);
      contexte.beginPath();
      contexte.moveTo(depart.x, depart.y);
      contexte.lineTo(arrivee.x, arrivee.y);
      contexte.stroke();
      longueur.current += Math.hypot(arrivee.x - depart.x, arrivee.y - depart.y);
      dernierPoint.current = arrivee;
      if (!signee && longueur.current >= LONGUEUR_MINIMALE) {
        setSignee(true);
        onChange(true);
      }
    }

    function terminer() {
      dernierPoint.current = null;
    }

    function effacer() {
      const element = canvas.current;
      element?.getContext('2d')?.clearRect(0, 0, element.width, element.height);
      longueur.current = 0;
      setSignee(false);
      onChange(false);
    }

    useImperativeHandle(ref, () => ({
      image: () => (signee && canvas.current ? canvas.current.toDataURL('image/png') : null),
      effacer,
    }));

    return (
      <div className={styles.signature}>
        <canvas
          ref={canvas}
          aria-label="Zone de signature : signez avec le doigt, un stylet ou la souris"
          role="img"
          onPointerDown={commencer}
          onPointerMove={dessiner}
          onPointerUp={terminer}
          onPointerCancel={terminer}
          onPointerLeave={terminer}
        />
        <button type="button" className={styles.effacer} onClick={effacer}>
          Effacer
        </button>
        <div className={styles.ligneSignature} />
        {!signee && <div className={styles.invite}>Signez ici</div>}
      </div>
    );
  },
);
