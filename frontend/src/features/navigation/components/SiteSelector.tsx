'use client';

import { useAuth } from '@/shared/auth/AuthProvider';
import { useSite, type SelectedSite } from '@/shared/auth/SiteProvider';
import { SegmentedControl, type OptionSegment } from '@/shared/ui';

/** Short names shown in the bar (e.g. "Startup Village Tunis" → "Tunis"). */
function shortName(lastName: string) {
  return lastName.replace(/^Startup Village\s+/i, '');
}

/**
 * Site switch (mockup):
 * - super administrator: "All sites", then each site;
 * - other roles: their own sites only.
 */
export function SiteSelector() {
  const { user } = useAuth();
  const { selectedSite, selectSite } = useSite();
  if (!user) return null;

  const options: OptionSegment<SelectedSite>[] = [
    ...(user.role === 'SUPER_ADMIN' ? [{ value: 'all', label: 'Tous les sites' }] : []),
    ...user.sites.map((site) => ({ value: site.id, label: shortName(site.name) })),
  ];

  return (
    <SegmentedControl label="Site" options={options} value={selectedSite} onChange={selectSite} />
  );
}
