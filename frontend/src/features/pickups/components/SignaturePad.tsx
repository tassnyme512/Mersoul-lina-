'use client';

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type PointerEvent,
} from 'react';
import styles from './pickups.module.css';

export interface SignaturePadRef {
  /** PNG image of the signature (data URL), or null if nothing was signed. */
  image: () => string | null;
  clear: () => void;
}

/** Below this stroke length (in pixels), it is not considered a signature. */
const MIN_LENGTH = 60;

/**
 * Handwritten signature area (RET-03): mouse, stylus or finger ("pointer" events).
 * It is drawn in high resolution so it stays sharp when the proof is printed.
 */
export const SignaturePad = forwardRef<SignaturePadRef, { onChange: (signed: boolean) => void }>(
  function SignaturePad({ onChange }, ref) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const lastPoint = useRef<{ x: number; y: number } | null>(null);
    const length = useRef(0);
    const [signed, setSigned] = useState(false);

    // Real drawing size = displayed size × screen density.
    useEffect(() => {
      const element = canvas.current;
      if (!element) return;
      const scale = window.devicePixelRatio || 1;
      const { width, height } = element.getBoundingClientRect();
      element.width = Math.round(width * scale);
      element.height = Math.round(height * scale);
      const context = element.getContext('2d');
      if (context) {
        context.scale(scale, scale);
        context.lineCap = 'round';
        context.lineJoin = 'round';
        context.lineWidth = 2.6;
        context.strokeStyle = '#14142b';
      }
    }, []);

    function position(event: PointerEvent<HTMLCanvasElement>) {
      const rect = event.currentTarget.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    }

    function start(event: PointerEvent<HTMLCanvasElement>) {
      event.currentTarget.setPointerCapture(event.pointerId);
      lastPoint.current = position(event);
    }

    function draw(event: PointerEvent<HTMLCanvasElement>) {
      const offset = lastPoint.current;
      const context = canvas.current?.getContext('2d');
      if (!offset || !context) return;
      const arrival = position(event);
      context.beginPath();
      context.moveTo(offset.x, offset.y);
      context.lineTo(arrival.x, arrival.y);
      context.stroke();
      length.current += Math.hypot(arrival.x - offset.x, arrival.y - offset.y);
      lastPoint.current = arrival;
      if (!signed && length.current >= MIN_LENGTH) {
        setSigned(true);
        onChange(true);
      }
    }

    function finish() {
      lastPoint.current = null;
    }

    function clear() {
      const element = canvas.current;
      element?.getContext('2d')?.clearRect(0, 0, element.width, element.height);
      length.current = 0;
      setSigned(false);
      onChange(false);
    }

    useImperativeHandle(ref, () => ({
      image: () => (signed && canvas.current ? canvas.current.toDataURL('image/png') : null),
      clear,
    }));

    return (
      <div className={styles.signature}>
        <canvas
          ref={canvas}
          aria-label="Zone de signature : signez avec le doigt, un stylet ou la souris"
          role="img"
          onPointerDown={start}
          onPointerMove={draw}
          onPointerUp={finish}
          onPointerCancel={finish}
          onPointerLeave={finish}
        />
        <button type="button" className={styles.clear} onClick={clear}>
          Effacer
        </button>
        <div className={styles.signatureLine} />
        {!signed && <div className={styles.prompt}>Signez ici</div>}
      </div>
    );
  },
);
