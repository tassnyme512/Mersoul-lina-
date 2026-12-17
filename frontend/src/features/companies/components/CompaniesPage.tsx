'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { listCompanies, type CompanyRow } from '@/services/companiesService';
import type { Page } from '@/services/referenceDataService';
import { useAuth } from '@/shared/auth/AuthProvider';
import { useSite } from '@/shared/auth/SiteProvider';
import type { ContractType } from '@/shared/constants/enums';
import { CONTRACT_LABELS } from '@/shared/constants/labels';
import { Icon } from '@/shared/icons/Icon';
import { Alert, Button, Chip, Field, PageHeader, Pagination, Panel, Tag } from '@/shared/ui';
import table from '@/shared/ui/table.module.css';
import { CompanyBadge, CONTRACT_TONES } from './CompanyBadge';
import { CompanyDetail } from './CompanyDetail';
import styles from './companies.module.css';

const FILTERS: { value: ContractType | null; label: string }[] = [
  { value: null, label: 'Toutes' },
  { value: 'PRIVATE_OFFICE', label: CONTRACT_LABELS.PRIVATE_OFFICE },
  { value: 'OPEN_SPACE', label: CONTRACT_LABELS.OPEN_SPACE },
  { value: 'DOMICILIATION', label: CONTRACT_LABELS.DOMICILIATION },
];

/** "Companies and members" screen (super administrator). */
export function CompaniesPage() {
  const { user } = useAuth();
  const { selectedSite } = useSite();
  const siteId = selectedSite === 'all' ? undefined : selectedSite;
  const siteName = user?.sites.find((s) => s.id === siteId)?.name;

  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [contractType, setContractType] = useState<ContractType | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [result, setResult] = useState<Page<CompanyRow> | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Incremented after a change, to reload the list. */
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(input.trim());
      setPageNumber(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [input]);

  useEffect(() => {
    let cancelled = false;
    listCompanies({ siteId, search, contractType: contractType ?? undefined, page: pageNumber })
      .then((page) => {
        if (cancelled) return;
        setResult(page);
        setError(null);
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [siteId, search, contractType, pageNumber, version]);

  // The company shown on the right: the one clicked, otherwise the first of the list.
  const selected =
    result?.elements.find((company) => company.id === selectedId) ?? result?.elements[0] ?? null;

  return (
    <>
      <PageHeader
        title="Sociétés et membres"
        subtitle={`${result?.total ?? '…'} sociétés actives · ${siteName ? `site ${siteName.replace(/^Startup Village\s+/i, '')}` : 'tous les sites'}`}
        actions={
          <Link href="/companies/new">
            <Button variant="primary">
              <Icon name="plus" />
              Nouvelle société
            </Button>
          </Link>
        }
      />

      {error && <Alert>{error}</Alert>}

      <div className={styles.layout}>
        <Panel className={styles.listPanel}>
          <div className={styles.filters}>
            <div className={styles.search}>
              <Field
                label="Rechercher une société"
                icon="search"
                placeholder="Nom de la société"
                value={input}
                onChange={(e) => setInput(e.target.value)}
              />
            </div>
            <div role="group" aria-label="Filtrer par contrat" className={styles.chips}>
              {FILTERS.map((filter) => (
                <Chip
                  key={filter.label}
                  active={contractType === filter.value}
                  onClick={() => {
                    setContractType(filter.value);
                    setPageNumber(1);
                  }}
                >
                  {filter.label}
                </Chip>
              ))}
            </div>
          </div>

          <div className={styles.scroll}>
            <table className={table.table}>
              <thead>
                <tr>
                  <th>Société</th>
                  <th>Contrat</th>
                  <th>Bureau</th>
                  <th>Membres</th>
                  <th>En attente</th>
                </tr>
              </thead>
              <tbody>
                {result?.elements.map((company) => (
                  <tr
                    key={company.id}
                    className={`${table.clickable} ${company.id === selected?.id ? table.selected : ''}`}
                    onClick={() => setSelectedId(company.id)}
                  >
                    <td>
                      <button
                        type="button"
                        className={styles.companyName}
                        aria-pressed={company.id === selected?.id}
                        onClick={() => setSelectedId(company.id)}
                      >
                        <CompanyBadge
                          name={company.companyName}
                          active={company.id === selected?.id}
                        />
                        {company.companyName}
                      </button>
                    </td>
                    <td>
                      <Tag tone={CONTRACT_TONES[company.contractType]}>
                        {CONTRACT_LABELS[company.contractType]}
                      </Tag>
                    </td>
                    <td>{company.officeNumber ?? <span className={table.muted}>—</span>}</td>
                    <td>{company.memberCount}</td>
                    <td>
                      {company.pendingCount > 0 ? (
                        <span className={styles.pending}>
                          <span aria-hidden="true" className={styles.dot} />
                          {company.pendingCount}
                        </span>
                      ) : (
                        <span className={table.muted}>—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {result && result.total === 0 && (
            <div className={table.empty}>
              {search || contractType
                ? 'Aucune société ne correspond à ces critères.'
                : 'Aucune société pour le moment.'}
            </div>
          )}
          {result && (
            <Pagination
              page={result.page}
              size={result.size}
              total={result.total}
              onChange={setPageNumber}
            />
          )}
        </Panel>

        {selected && (
          <CompanyDetail
            key={selected.id}
            company={selected}
            onChanged={() => setVersion((v) => v + 1)}
          />
        )}
      </div>
    </>
  );
}
