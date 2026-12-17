'use client';

import { useEffect, useState } from 'react';
import { listAudit, type AuditCategory, type AuditEntry } from '@/services/auditService';
import type { Page } from '@/services/referenceDataService';
import { useSite } from '@/shared/auth/SiteProvider';
import { Icon } from '@/shared/icons/Icon';
import { Alert, Avatar, Button, Chip, PageHeader, Pagination, Panel, Tag } from '@/shared/ui';
import table from '@/shared/ui/table.module.css';
import { downloadCsv } from '@/shared/utils/csv';
import { formatWhen } from '@/shared/utils/dates';
import { actionLabel, changes, entityLabel } from './auditLabels';
import styles from './audit.module.css';

const FILTERS: { value: AuditCategory | null; label: string }[] = [
  { value: null, label: 'Toutes les actions' },
  { value: 'MAIL', label: 'Courriers' },
  { value: 'PICKUP', label: 'Retraits' },
  { value: 'CORRECTION', label: 'Corrections' },
  { value: 'SETTINGS', label: 'Paramètres' },
  { value: 'LOGIN', label: 'Connexions' },
];

const FULL_DATE = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'medium' });

const author = (entry: AuditEntry) =>
  entry.user ? `${entry.user.firstName} ${entry.user.lastName}` : 'Système';

/** "Audit log" screen (manager and super administrator): read-only. */
export function AuditLogPage() {
  const { selectedSite } = useSite();
  const siteId = selectedSite === 'all' ? undefined : selectedSite;
  const [category, setCategory] = useState<AuditCategory | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [result, setResult] = useState<Page<AuditEntry> | null>(null);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listAudit({ siteId, category: category ?? undefined, page: pageNumber })
      .then((page) => {
        if (cancelled) return;
        setResult(page);
        setError(null);
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [siteId, category, pageNumber]);

  /** The 500 latest entries matching the filter, in a file that Excel opens. */
  async function exportCsv() {
    setExporting(true);
    try {
      const page = await listAudit({ siteId, category: category ?? undefined, size: 500 });
      downloadCsv(`journal-audit-${new Date().toISOString().slice(0, 10)}.csv`, [
        ['Date', 'Auteur', 'Action', 'Objet', 'Adresse IP', 'Avant → après'],
        ...page.elements.map((entry) => [
          FULL_DATE.format(new Date(entry.dateTime)),
          author(entry),
          actionLabel(entry).label,
          `${entityLabel(entry.entity)} ${entry.label ?? ''}`.trim(),
          entry.ipAddress ?? '',
          changes(entry)
            .map((c) => `${c.field} : ${c.before ?? '—'} → ${c.after ?? '—'}`)
            .join(' | '),
        ]),
      ]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Journal d'audit"
        subtitle="Toute action est conservée avec son auteur, sa date, son adresse IP et les valeurs avant et après"
        actions={
          <Button onClick={exportCsv} disabled={exporting || result?.total === 0}>
            <Icon name="download" />
            {exporting ? 'Export…' : 'Exporter en CSV'}
          </Button>
        }
      />
      {error && <Alert>{error}</Alert>}

      <Panel className={styles.panel}>
        <div className={styles.toolbar}>
          <div role="group" aria-label="Filtrer les actions" className={styles.chips}>
            {FILTERS.map((filter) => (
              <Chip
                key={filter.label}
                active={category === filter.value}
                onClick={() => {
                  setCategory(filter.value);
                  setPageNumber(1);
                }}
              >
                {filter.label}
              </Chip>
            ))}
          </div>
          <span className={styles.readOnly}>
            <Icon name="lock" size={13} />
            Lecture seule
          </span>
        </div>

        <div className={styles.scroll}>
          <table className={table.table}>
            <thead>
              <tr>
                <th>Date</th>
                <th>Auteur</th>
                <th>Action</th>
                <th>Objet</th>
                <th>Adresse IP</th>
                <th>Valeur (avant → après)</th>
              </tr>
            </thead>
            <tbody>
              {result?.elements.map((entry) => {
                const action = actionLabel(entry);
                const list = changes(entry);
                return (
                  <tr key={entry.id}>
                    <td className={styles.date} title={FULL_DATE.format(new Date(entry.dateTime))}>
                      {formatWhen(entry.dateTime)}
                    </td>
                    <td>
                      <div className={table.person}>
                        {entry.user ? (
                          <Avatar firstName={entry.user.firstName} lastName={entry.user.lastName} />
                        ) : (
                          <span className={styles.system} aria-hidden="true">
                            <Icon name="clock" size={14} />
                          </span>
                        )}
                        <span>{author(entry)}</span>
                      </div>
                    </td>
                    <td>
                      <Tag tone={action.tone}>{action.label}</Tag>
                    </td>
                    <td>
                      {entityLabel(entry.entity)}{' '}
                      {entry.label && <span className={styles.object}>{entry.label}</span>}
                    </td>
                    <td className={styles.ip}>{entry.ipAddress ?? '—'}</td>
                    <td className={styles.values}>
                      {list.length === 0 && <span className={table.muted}>—</span>}
                      {list.slice(0, 2).map((change) => (
                        <div key={change.field} className={styles.change}>
                          {change.before !== null && (
                            <s>
                              {change.field} : {change.before}
                            </s>
                          )}
                          <b>
                            {change.field} : {change.after ?? '—'}
                          </b>
                        </div>
                      ))}
                      {list.length > 2 && (
                        <small className={table.muted}>
                          + {list.length - 2} autre{list.length > 3 ? 's' : ''} champ
                          {list.length > 3 ? 's' : ''}
                        </small>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {result && result.total === 0 && (
          <div className={table.empty}>Aucune action enregistrée pour ce filtre.</div>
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
    </>
  );
}
