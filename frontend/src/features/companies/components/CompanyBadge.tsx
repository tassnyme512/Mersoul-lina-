import type { ContractType } from '@/shared/constants/enums';
import type { TagTone } from '@/shared/ui';
import styles from './companies.module.css';

/** Color of the contract label: private office, open space, domiciliation. */
export const CONTRACT_TONES: Record<ContractType, TagTone> = {
  PRIVATE_OFFICE: 'indigo',
  OPEN_SPACE: 'mint',
  DOMICILIATION: 'sand',
};

/** Initials of a company in a rounded square ("TN" for TechNova). */
export function CompanyBadge({
  name,
  active = false,
  size = 'normal',
}: {
  name: string;
  active?: boolean;
  size?: 'normal' | 'large';
}) {
  const words = name.trim().split(/\s+/);
  const initials = (
    words.length > 1 ? `${words[0][0]}${words[1][0]}` : words[0].slice(0, 2)
  ).toUpperCase();
  return (
    <span
      aria-hidden="true"
      className={`${styles.badge} ${active ? styles.badgeActive : ''} ${size === 'large' ? styles.badgeLarge : ''}`}
    >
      {initials}
    </span>
  );
}
