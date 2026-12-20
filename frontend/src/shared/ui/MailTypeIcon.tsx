import type { MailType } from '../constants/enums';
import { Icon, type IconName } from '../icons/Icon';

/** Icon and color of each item type ("Mail" mockup). */
export const TYPE_APPEARANCE: Record<
  MailType,
  { icon: IconName; color: string; shortLabel: string }
> = {
  LETTER: { icon: 'letter', color: '#0A7CB0', shortLabel: 'Lettre' },
  PARCEL: { icon: 'parcel', color: '#0A7CB0', shortLabel: 'Colis' },
  REGISTERED: { icon: 'registered', color: '#D81B52', shortLabel: 'Recommandé' },
  GIFT: { icon: 'gift', color: '#D98E04', shortLabel: 'Cadeau' },
  DOCUMENT_CONFIDENTIAL: { icon: 'lock', color: '#033958', shortLabel: 'Confidentiel' },
};

export function MailTypeIcon({ type, size = 16 }: { type: MailType; size?: number }) {
  const { icon, color } = TYPE_APPEARANCE[type];
  return <Icon name={icon} size={size} color={color} />;
}
