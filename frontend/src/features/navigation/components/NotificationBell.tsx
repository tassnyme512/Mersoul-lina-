'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { countNotifications } from '@/services/notificationsService';
import { useSite } from '@/shared/auth/SiteProvider';
import { Icon } from '@/shared/icons/Icon';
import styles from './navigation.module.css';

/** Every minute: this is also the pace of the send retries on the server side. */
const INTERVAL_MS = 60_000;

/**
 * Bell in the bar: a red badge shows the number of emails that could not be sent
 * on the selected site. A click opens the notification history.
 */
export function NotificationBell() {
  const { selectedSite } = useSite();
  const currentPath = usePathname();
  const [failures, setFailures] = useState(0);
  const siteId = selectedSite === 'all' ? undefined : selectedSite;

  useEffect(() => {
    let cancelled = false;
    const refresh = () =>
      countNotifications(siteId)
        .then((counters) => !cancelled && setFailures(counters.failures))
        .catch(() => undefined);
    refresh();
    const timer = setInterval(refresh, INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
    // currentPath: also refresh when changing page (e.g. after a "Resend").
  }, [siteId, currentPath]);

  const label =
    failures > 0
      ? `Notifications : ${failures} email${failures > 1 ? 's' : ''} non envoyé${failures > 1 ? 's' : ''}`
      : 'Notifications';

  return (
    <Link href="/notifications" aria-label={label} title={label} className={styles.round}>
      <Icon name="bell" />
      {failures > 0 && <span className={styles.bellBadge}>{failures > 9 ? '9+' : failures}</span>}
    </Link>
  );
}
