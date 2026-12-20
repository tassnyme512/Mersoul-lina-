import type { Carrier } from '@/services/referenceDataService';
import { AddCarrier, Field, Chip } from '@/shared/ui';
import { Step } from './Step';
import styles from './reception.module.css';

/** "Hand delivered": no carrier. */
export const HAND_DELIVERED = 'main';

interface CarrierPickerProps {
  carriers: Carrier[];
  carrierId: string | null;
  trackingNumber: string;
  trackingRequired: boolean;
  sender: string;
  description: string;
  confidential: boolean;
  onCarrier: (id: string) => void;
  onNumberTracking: (number: string) => void;
  onSender: (sender: string) => void;
  onDescription: (description: string) => void;
  driverPhone: string;
  onDriverPhone: (phone: string) => void;
  /** A carrier added with "+ Autre transporteur". */
  onCarrierAdded: (carrier: Carrier) => void;
}

/** Step 2: carrier (or a new one), tracking number and driver's phone (REC-04). */
export function CarrierPicker({
  carriers,
  carrierId,
  trackingNumber,
  trackingRequired,
  sender,
  description,
  confidential,
  onCarrier,
  onNumberTracking,
  onSender,
  onDescription,
  driverPhone,
  onDriverPhone,
  onCarrierAdded,
}: CarrierPickerProps) {
  // A real carrier is chosen (not "hand delivered"): its driver's number can be noted.
  const realCarrier = carrierId !== null && carrierId !== HAND_DELIVERED;
  return (
    <Step number={2} title="Qui l'a apporté ?">
      <div className={styles.chips} role="group" aria-label="Transporteur">
        {carriers.map((carrier) => (
          <Chip
            key={carrier.id}
            active={carrierId === carrier.id}
            onClick={() => onCarrier(carrier.id)}
          >
            {carrier.name}
          </Chip>
        ))}
        <Chip active={carrierId === HAND_DELIVERED} onClick={() => onCarrier(HAND_DELIVERED)}>
          Déposé à la main
        </Chip>
        <AddCarrier onAdded={onCarrierAdded} />
      </div>
      <div className={styles.fieldRow}>
        <Field
          label={
            trackingRequired
              ? 'Numéro de suivi (obligatoire pour un recommandé)'
              : 'Numéro de suivi'
          }
          icon="scan"
          value={trackingNumber}
          onChange={(e) => onNumberTracking(e.target.value)}
          placeholder="Saisir ou scanner le code-barres"
          // A barcode scanner gun behaves like a keyboard: it "types" the number into this field.
          autoComplete="off"
        />
        {realCarrier && (
          <Field
            label="Numéro du livreur (facultatif)"
            icon="phone"
            type="tel"
            inputMode="tel"
            value={driverPhone}
            onChange={(e) => onDriverPhone(e.target.value)}
            placeholder="Ex. : 22 333 444"
            maxLength={30}
            autoComplete="off"
          />
        )}
      </div>
      <div className={styles.fieldRow}>
        <Field
          label="Expéditeur (facultatif)"
          value={sender}
          onChange={(e) => onSender(e.target.value)}
          placeholder="Ex. : Ministère des Finances"
          maxLength={150}
        />
        {/* A confidential document never has a description (confidentiality rule). */}
        {!confidential && (
          <Field
            label="Description (facultatif)"
            value={description}
            onChange={(e) => onDescription(e.target.value)}
            placeholder="Ex. : carton moyen, fragile"
            maxLength={500}
          />
        )}
      </div>
    </Step>
  );
}
