import type { Location } from '@/services/referenceDataService';
import { Icon } from '@/shared/icons/Icon';
import { Step } from './Step';
import styles from './reception.module.css';

interface LocationPickerProps {
  locations: Location[];
  locationId: string | null;
  onChange: (id: string) => void;
}

/** The suggested location: the one with proportionally the most free space. */
export function suggestedLocation(locations: Location[]): Location | null {
  const available = locations.filter((e) => e.occupancy < e.capacity);
  if (available.length === 0) return null;
  return available.reduce((best, e) =>
    e.occupancy / e.capacity < best.occupancy / best.capacity ? e : best,
  );
}

/** Step 5: storage location, with how full each one is (REC-08). */
export function LocationPicker({ locations, locationId, onChange }: LocationPickerProps) {
  const suggestion = suggestedLocation(locations);

  return (
    <Step number={5} title="Où le ranger ?">
      <div className={styles.locations} role="group" aria-label="Emplacement">
        {locations.map((location) => {
          const full = location.occupancy >= location.capacity;
          const rate = Math.min(100, (location.occupancy / location.capacity) * 100);
          return (
            <button
              key={location.id}
              type="button"
              className={styles.location}
              aria-pressed={locationId === location.id}
              disabled={full}
              title={`${location.label}${full ? ' (plein)' : ''}`}
              onClick={() => onChange(location.id)}
            >
              <span className={styles.locationHead}>
                <Icon name="pin" size={18} />
                {location.code}
              </span>
              <small className={styles.locationLabel}>{location.label}</small>
              <small className={styles.locationCount}>
                {full ? 'Plein' : `${location.occupancy}/${location.capacity} occupés`}
              </small>
              <span className={styles.gauge}>
                <i style={{ width: `${rate}%` }} data-high={rate > 80 || undefined} />
              </span>
              {suggestion?.id === location.id && <span className={styles.suggested}>Suggéré</span>}
            </button>
          );
        })}
      </div>
      {suggestion && (
        <div className={styles.note}>
          <Icon name="star" size={15} color="var(--ml-primary)" />
          {suggestion.code} est suggéré : c&apos;est l&apos;emplacement qui a le plus de place
          libre.
        </div>
      )}
    </Step>
  );
}
