import Image from 'next/image';
import styles from './login.module.css';

/** Left side of the login screen: a photo of the Cothinking space, cut on a slant like the logo blocks. */
export function BrandPanel() {
  return (
    <div className={styles.brand}>
      <Image
        src="/brand/cothinking.jpg"
        alt="L'espace Cothinking de Startup Village"
        fill
        priority
        sizes="(max-width: 900px) 100vw, 58vw"
        className={styles.photo}
      />
    </div>
  );
}
