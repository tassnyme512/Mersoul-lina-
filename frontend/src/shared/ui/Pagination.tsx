import { Icon } from '../icons/Icon';
import styles from './table.module.css';

interface PaginationProps {
  page: number;
  size: number;
  total: number;
  onChange: (page: number) => void;
}

/** "1 à 20 sur 42" + previous / next buttons, under a table. */
export function Pagination({ page, size, total, onChange }: PaginationProps) {
  if (total === 0) return null;
  const pageCount = Math.max(1, Math.ceil(total / size));
  const first = (page - 1) * size + 1;
  const last = Math.min(page * size, total);
  return (
    <div className={styles.footer}>
      <span>
        {first} à {last} sur {total}
      </span>
      {pageCount > 1 && (
        <div className={styles.pagination}>
          <button
            type="button"
            aria-label="Page précédente"
            disabled={page <= 1}
            onClick={() => onChange(page - 1)}
          >
            <Icon name="chevronLeft" size={14} />
          </button>
          <span>
            {page} / {pageCount}
          </span>
          <button
            type="button"
            aria-label="Page suivante"
            disabled={page >= pageCount}
            onClick={() => onChange(page + 1)}
          >
            <Icon name="chevronRight" size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
