import type { OutgoingStatus } from '@/shared/constants/enums';
import { OUTGOING_STATUS_LABELS } from '@/shared/constants/labels';
import { Tag, type TagTone } from '@/shared/ui';

const TONES: Record<OutgoingStatus, TagTone> = {
  PREPARED: 'neutral',
  SENT: 'indigo',
  DELIVERED: 'mint',
};

/** Préparé / Envoyé / Livré. */
export function OutgoingStatusTag({ status }: { status: OutgoingStatus }) {
  return <Tag tone={TONES[status]}>{OUTGOING_STATUS_LABELS[status]}</Tag>;
}
