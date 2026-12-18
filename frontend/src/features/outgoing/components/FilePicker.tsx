import { Icon, type IconName } from '@/shared/icons/Icon';
import styles from './outgoing.module.css';

/** Dashed tile to choose a file (scan of the document, proof of deposit). */
export function FilePicker({
  label,
  icon,
  file,
  onChange,
}: {
  label: string;
  icon: IconName;
  file: File | null;
  onChange: (file: File | null) => void;
}) {
  return (
    <label className={`${styles.fileTile} ${file ? styles.fileChosen : ''}`}>
      <Icon name={file ? 'check' : icon} size={18} />
      <b>{label}</b>
      <small>{file ? file.name : 'PDF ou photo'}</small>
      <input
        type="file"
        accept="application/pdf,image/jpeg,image/png,image/webp"
        hidden
        onChange={(e) => onChange(e.target.files?.[0] ?? null)}
      />
    </label>
  );
}
