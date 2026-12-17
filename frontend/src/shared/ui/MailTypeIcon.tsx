import type { MailType } from '../constants/enums';
import { Icon, type IconName } from '../icons/Icon';

/** Icon and color of each item type ("Mail" mockup). */
export const TYPE_APPEARANCE: Record<
  MailType,
  { icon: IconName; color: string; shortLabel: string }
> = {
  LETTER: { icon: 'letter', color: '#5B5FEF', shortLabel: 'Lettre' },
  PARCEL: { icon: 'parcel', color: '#5B5FEF', shortLabel: 'Colis' },
  REGISTERED: { icon: 'registered', color: '#E04848', shortLabel: 'Recommandé' },
  GIFT: { icon: 'gift', color: '#D68C1E', shortLabel: 'Cadeau' },
  DOCUMENT_CONFIDENTIAL: { icon: 'lock', color: '#14142B', shortLabel: 'Confidentiel' },
};

export function MailTypeIcon({ type, size = 16 }: { type: MailType; size?: number }) {
  const { icon, color } = TYPE_APPEARANCE[type];
  return <Icon name={icon} size={size} color={color} />;
}
