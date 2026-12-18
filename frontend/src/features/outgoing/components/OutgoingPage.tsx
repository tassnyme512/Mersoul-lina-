'use client';

import { useEffect, useState } from 'react';
import {
  listOutgoing,
  type OutgoingMail,
  type OutgoingPage as Result,
} from '@/services/outgoingService';
import { useAuth } from '@/shared/auth/AuthProvider';
import { useSite } from '@/shared/auth/SiteProvider';
import type { OutgoingStatus } from '@/shared/constants/enums';
import { OUTGOING_STATUS_LABELS } from '@/shared/constants/labels';
import { Icon } from '@/shared/icons/Icon';
import { Alert, Avatar, Button, Chip, Field, PageHeader, Pagination, Panel } from '@/shared/ui';
import table from '@/shared/ui/table.module.css';
import { NewOutgoingForm } from './NewOutgoingForm';
import { OutgoingDetail } from './OutgoingDetail';
import { OutgoingStatusTag } from './OutgoingStatusTag';
import styles from './outgoing.module.css';

const FILTERS: (OutgoingStatus | null)[] = [null, 'PREPARED', 'SENT', 'DELIVERED'];

/** "Courrier sortant" screen: items companies send from the front desk (SOR-01 to SOR-03). */
export function OutgoingPage() {
  const { user } = useAuth();
  const { selectedSite } = useSite();
  const siteId = selectedSite === 'all' ? undefined : selectedSite;
  const canWrite = user?.role === 'RECEPTIONIST' || user?.role === 'SUPER_ADMIN';

  const [status, setStatus] = useState<OutgoingStatus | null>(null);
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [pageNumber, setPageNumber] = useState(1);
  const [result, setResult] = useState<Result | null>(null);
  /** Right column: the form of a new item (null) or the item selected in the list. */
  const [selected, setSelected] = useState<OutgoingMail | null>(null);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(input.trim());
      setPageNumber(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [input]);

  useEffect(() => {
    let cancelled = false;
    listOutgoing({ siteId, status: status ?? undefined, search, page: pageNumber })
      .then((page) => {
        if (cancelled) return;
        setResult(page);
        setError(null);
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [siteId, status, search, pageNumber, version]);

  /** After a change: the list reloads and the right column shows the item as it is now. */
  function changed(outgoing: OutgoingMail) {
    setSelected(outgoing);
    setVersion((v) => v + 1);
  }

  const total = result
    ? Object.values(result.counters).reduce((sum, count) => sum + count, 0)
    : undefined;

  return (
    <>
      <PageHeader
        title="Courrier sortant"
        subtitle="Ce que les sociétés expédient depuis l'accueil"
        actions={
          canWrite && (
            <Button variant="primary" onClick={() => setSelected(null)}>
              <Icon name="plus" />
              Nouvel envoi
            </Button>
          )
        }
      />
      {error && <Alert>{error}</Alert>}

      <div className={styles.layout}>
        <Panel className={styles.listPanel}>
          <div className={styles.listHead}>
            <h2>Envois sortants</h2>
            <div className={styles.search}>
              <Field
                label="Rechercher"
                icon="search"
                placeholder="Numéro, société, destinataire, suivi"
                value={input}
                onChange={(e) => setInput(e.target.value)}
              />
            </div>
          </div>
          <div role="group" aria-label="Filtrer par statut" className={styles.chips}>
            {FILTERS.map((filter) => (
              <Chip
                key={filter ?? 'all'}
                active={status === filter}
                counter={filter ? result?.counters[filter] : total}
                onClick={() => {
                  setStatus(filter);
                  setPageNumber(1);
                }}
              >
                {filter ? OUTGOING_STATUS_LABELS[filter] : 'Tous'}
              </Chip>
            ))}
          </div>

          <div className={styles.scroll}>
            <table className={table.table}>
              <thead>
                <tr>
                  <th>Numéro</th>
                  <th>Société</th>
                  <th>Destinataire</th>
                  <th>Transporteur</th>
                  <th>Statut</th>
                  <th>Pièces</th>
                </tr>
              </thead>
              <tbody>
                {result?.elements.map((outgoing) => (
                  <tr
                    key={outgoing.id}
                    className={`${table.clickable} ${outgoing.id === selected?.id ? table.selected : ''}`}
                    onClick={() => setSelected(outgoing)}
                  >
                    <td>
                      <button
                        type="button"
                        className={styles.number}
                        aria-pressed={outgoing.id === selected?.id}
                        onClick={() => setSelected(outgoing)}
                      >
                        {outgoing.internalNumber}
                      </button>
                    </td>
                    <td>
                      <div className={table.person}>
                        <Avatar firstName={outgoing.company.companyName} lastName=" " />
                        <b>{outgoing.company.companyName}</b>
                      </div>
                    </td>
                    <td>
                      <div className={styles.recipient}>
                        <b>{outgoing.recipient}</b>
                        <small>{outgoing.address}</small>
                      </div>
                    </td>
                    <td>{outgoing.carrier?.name ?? 'Main propre'}</td>
                    <td>
                      <OutgoingStatusTag status={outgoing.status} />
                    </td>
                    <td>
                      <span className={styles.files}>
                        <span
                          title={outgoing.hasScan ? 'Scan du document' : 'Pas de scan'}
                          className={outgoing.hasScan ? undefined : styles.missing}
                        >
                          <Icon name="document" size={16} />
                        </span>
                        <span
                          title={outgoing.hasDepositProof ? 'Preuve de dépôt' : 'Pas de preuve'}
                          className={outgoing.hasDepositProof ? undefined : styles.missing}
                        >
                          <Icon name="check" size={16} />
                        </span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {result?.total === 0 && (
            <div className={table.empty}>
              {search || status
                ? 'Aucun envoi ne correspond à ces critères.'
                : 'Aucun envoi pour le moment.'}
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

        {selected ? (
          <OutgoingDetail
            key={selected.id}
            outgoing={selected}
            canWrite={canWrite}
            onChanged={changed}
          />
        ) : canWrite && siteId ? (
          <NewOutgoingForm key={siteId} siteId={siteId} onCreated={changed} />
        ) : (
          <Panel className={styles.side}>
            <p className={table.muted}>
              {canWrite
                ? 'Choisissez un site dans la barre du haut pour enregistrer un envoi.'
                : 'Cliquez sur un envoi pour voir son détail.'}
            </p>
          </Panel>
        )}
      </div>
    </>
  );
}
