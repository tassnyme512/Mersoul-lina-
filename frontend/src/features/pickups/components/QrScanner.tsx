'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Button } from '@/shared/ui';
import { Icon } from '@/shared/icons/Icon';
import styles from './pickups.module.css';

/** One frame analyzed every 150 ms: fast enough for the eye, light for the tablet. */
const INTERVAL_MS = 150;

interface QrScannerProps {
  /** Called once per QR code read. The scanner pauses while `active` is false. */
  onCode: (text: string) => void;
  active: boolean;
}

/**
 * QR code reading with the camera (RET-01): the computer webcam or the tablet's back camera.
 * Frames stay in the browser: nothing is sent to the server, only the decoded text is used.
 * The camera is only available over HTTPS or on localhost (browser rule).
 */
export function QrScanner({ onCode, active }: QrScannerProps) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [state, setState] = useState<'off' | 'starting' | 'active' | 'error'>('off');
  const [error, setError] = useState<string | null>(null);
  const onCodeRef = useRef(onCode);
  const activeRef = useRef(active);

  useEffect(() => {
    onCodeRef.current = onCode;
    activeRef.current = active;
  }, [onCode, active]);

  const stop = useCallback(() => {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
  }, []);

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setState('error');
      setError(
        "La caméra n'est pas disponible ici (il faut HTTPS ou localhost). Saisissez le numéro à droite.",
      );
      return;
    }
    setState('starting');
    setError(null);
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
        audio: false,
      });
      if (video.current) {
        video.current.srcObject = stream.current;
        await video.current.play();
      }
      setState('active');
    } catch {
      setState('error');
      setError(
        'Accès à la caméra refusé ou impossible. Autorisez la caméra, ou saisissez le numéro.',
      );
    }
  }, []);

  // Reading loop: a video frame → jsQR → QR code text.
  useEffect(() => {
    if (state !== 'active') return;
    const timer = setInterval(() => {
      const element = video.current;
      if (!activeRef.current || !element || element.readyState < 2) return;
      const width = element.videoWidth;
      const height = element.videoHeight;
      if (!width || !height) return;
      canvas.current ??= document.createElement('canvas');
      canvas.current.width = width;
      canvas.current.height = height;
      const context = canvas.current.getContext('2d', { willReadFrequently: true });
      if (!context) return;
      context.drawImage(element, 0, 0, width, height);
      const image = context.getImageData(0, 0, width, height);
      const result = jsQR(image.data, width, height, { inversionAttempts: 'dontInvert' });
      if (result?.data) {
        onCodeRef.current(result.data);
      }
    }, INTERVAL_MS);
    return () => clearInterval(timer);
  }, [state]);

  // The camera turns off when leaving the screen.
  useEffect(() => stop, [stop]);

  return (
    <div className={styles.camera}>
      <video
        ref={video}
        muted
        playsInline
        aria-label="Image de la caméra"
        hidden={state !== 'active'}
      />
      <span className={styles.cameraLabel}>
        <i />
        {state === 'active' ? 'Caméra active' : 'Caméra'}
      </span>

      {state === 'active' ? (
        <div className={styles.viewfinder} aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
          {active && <div className={styles.scanLine} />}
        </div>
      ) : (
        <div className={styles.cameraOff}>
          <Icon name="scan" size={40} />
          {error ?? 'Présentez le QR code reçu par email devant la caméra.'}
          <Button variant="primary" onClick={start} disabled={state === 'starting'}>
            <Icon name="camera" size={16} />
            {state === 'starting'
              ? 'Démarrage…'
              : state === 'error'
                ? 'Réessayer'
                : 'Activer la caméra'}
          </Button>
        </div>
      )}
    </div>
  );
}
