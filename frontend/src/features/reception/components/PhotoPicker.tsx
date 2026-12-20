'use client';

import { useEffect, useMemo } from 'react';
import { Icon } from '@/shared/icons/Icon';
import { Step } from './Step';
import styles from './reception.module.css';

export const MAX_PHOTOS = 5;

interface PhotoPickerProps {
  photos: File[];
  confidential: boolean;
  onChange: (photos: File[]) => void;
}

/** Step 4: photos of the item (REC-06). "Prendre une photo" opens the camera on a tablet. */
export function PhotoPicker({ photos, confidential, onChange }: PhotoPickerProps) {
  // Local previews of the chosen images (released when the list changes).
  const previews = useMemo(() => photos.map((photo) => URL.createObjectURL(photo)), [photos]);
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

  if (confidential) {
    return (
      <Step number={4} title="Photos du courrier">
        <div className={styles.note} style={{ marginTop: 0 }}>
          <Icon name="lock" size={16} />
          Document confidentiel : aucune photo n&apos;est prise ni envoyée.
        </div>
      </Step>
    );
  }

  function add(files: FileList | null) {
    if (!files) return;
    onChange([...photos, ...Array.from(files)].slice(0, MAX_PHOTOS));
  }

  return (
    <Step
      number={4}
      title="Photos du courrier"
      help={`${photos.length}/${MAX_PHOTOS} · facultatif`}
    >
      <div className={styles.photos}>
        {photos.map((photo, index) => (
          <div key={`${photo.name}-${index}`} className={styles.thumbnail}>
            {/* eslint-disable-next-line @next/next/no-img-element -- local preview (blob:), no optimization possible */}
            <img src={previews[index]} alt={`Photo ${index + 1}`} />
            <button
              type="button"
              className={styles.remove}
              aria-label={`Retirer la photo ${index + 1}`}
              onClick={() => onChange(photos.filter((_, i) => i !== index))}
            >
              <Icon name="cross" size={12} thickness={2.4} />
            </button>
          </div>
        ))}

        {photos.length < MAX_PHOTOS && (
          <>
            <label className={styles.addPhoto}>
              <Icon name="camera" />
              Prendre une photo
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => add(e.target.files)}
              />
            </label>
            <label className={styles.addPhoto}>
              <Icon name="upload" />
              Téléverser
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={(e) => add(e.target.files)}
              />
            </label>
          </>
        )}
      </div>
    </Step>
  );
}
