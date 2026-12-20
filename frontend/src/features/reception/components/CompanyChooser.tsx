'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { searchCompanies, type Company } from '@/services/referenceDataService';
import { Icon } from '@/shared/icons/Icon';
import { Avatar, Field } from '@/shared/ui';
import styles from './reception.module.css';

interface CompanyChooserProps {
  siteId: string;
  value: Company | null;
  /** A company not to offer (the one the person is leaving). */
  exclude?: string;
  onChange: (company: Company) => void;
}

/** Choice of the company where the person works: Startup Village first, then a search. */
export function CompanyChooser({ siteId, value, exclude, onChange }: CompanyChooserProps) {
  const [search, setSearch] = useState('');
  const [companies, setCompanies] = useState<Company[]>([]);

  // First the site's companies (Startup Village comes first), then the search, 250 ms after typing.
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(
      () => {
        searchCompanies(siteId, search.trim())
          .then((page) => !cancelled && setCompanies(page.elements))
          .catch(() => !cancelled && setCompanies([]));
      },
      search ? 250 : 0,
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [siteId, search]);

  const shown = companies.filter((company) => company.id !== exclude).slice(0, 6);

  return (
    <div className={styles.companyChooser}>
      <Field
        label="Société où il travaille"
        icon="building"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Chercher une société du site"
        autoComplete="off"
      />
      <div className={styles.companies} role="group" aria-label="Société">
        {shown.map((company) => (
          <button
            key={company.id}
            type="button"
            className={styles.company}
            aria-pressed={value?.id === company.id}
            onClick={() => onChange(company)}
          >
            {company.isHost ? (
              <Image src="/brand/startup-village.png" alt="" width={34} height={22} />
            ) : (
              <Avatar
                firstName={company.companyName}
                lastName={company.companyName.split(' ')[1] ?? ''}
              />
            )}
            <span>
              <b>{company.companyName}</b>
              <small>
                {company.isHost
                  ? 'Équipe du site · manager'
                  : (company.officeNumber ?? 'Société cliente')}
              </small>
            </span>
            {value?.id === company.id && <Icon name="check" size={18} thickness={2.6} />}
          </button>
        ))}
        {shown.length === 0 && (
          <div className={styles.empty}>Aucune société trouvée sur ce site.</div>
        )}
      </div>
    </div>
  );
}
