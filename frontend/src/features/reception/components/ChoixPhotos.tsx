'use client';

import { useEffect, useMemo } from 'react';
import { Icone } from '@/shared/icones/Icone';
import { Etape } from './Etape';
import styles from './reception.module.css';

export const PHOTOS_MAX = 5;

interface ChoixPhotosProps {
  photos: File[];
  confidentiel: boolean;
  onChange: (photos: File[]) => void;
}

/** Étape 4 : photos de l'envoi (REC-06). « Prendre une photo » ouvre l'appareil photo sur tablette. */
export function ChoixPhotos({ photos, confidentiel, onChange }: ChoixPhotosProps) {
  // Aperçus locaux des images choisies (libérés quand la liste change).
  const apercus = useMemo(() => photos.map((photo) => URL.createObjectURL(photo)), [photos]);
  useEffect(() => () => apercus.forEach((url) => URL.revokeObjectURL(url)), [apercus]);

  if (confidentiel) {
    return (
      <Etape numero={4} titre="Photos de l'envoi">
        <div className={styles.note} style={{ marginTop: 0 }}>
          <Icone nom="cadenas" taille={16} />
          Document confidentiel : aucune photo n&apos;est prise ni envoyée.
        </div>
      </Etape>
    );
  }

  function ajouter(fichiers: FileList | null) {
    if (!fichiers) return;
    onChange([...photos, ...Array.from(fichiers)].slice(0, PHOTOS_MAX));
  }

  return (
    <Etape numero={4} titre="Photos de l'envoi" aide={`${photos.length}/${PHOTOS_MAX}`}>
      <div className={styles.photos}>
        {photos.map((photo, index) => (
          <div key={`${photo.name}-${index}`} className={styles.vignette}>
            {/* eslint-disable-next-line @next/next/no-img-element -- aperçu local (blob:), pas d'optimisation possible */}
            <img src={apercus[index]} alt={`Photo ${index + 1}`} />
            <button
              type="button"
              className={styles.retirer}
              aria-label={`Retirer la photo ${index + 1}`}
              onClick={() => onChange(photos.filter((_, i) => i !== index))}
            >
              <Icone nom="croix" taille={12} epaisseur={2.4} />
            </button>
          </div>
        ))}

        {photos.length < PHOTOS_MAX && (
          <>
            <label className={styles.ajoutPhoto}>
              <Icone nom="camera" />
              Prendre une photo
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => ajouter(e.target.files)}
              />
            </label>
            <label className={styles.ajoutPhoto}>
              <Icone nom="televerser" />
              Téléverser
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={(e) => ajouter(e.target.files)}
              />
            </label>
          </>
        )}
      </div>
    </Etape>
  );
}
