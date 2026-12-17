'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  createMember,
  deactivateMember,
  listMembers,
  type CompanyRow,
  type MemberRow,
} from '@/services/companiesService';
import { useAuth } from '@/shared/auth/AuthProvider';
import { CONTRACT_LABELS } from '@/shared/constants/labels';
import { Icon } from '@/shared/icons/Icon';
import { Alert, Avatar, Button, Field, Panel, Tag } from '@/shared/ui';
import table from '@/shared/ui/table.module.css';
import { CompanyBadge, CONTRACT_TONES } from './CompanyBadge';
import { EditCompanyModal } from './EditCompanyModal';
import styles from './companies.module.css';

const EMPTY_MEMBER = { firstName: '', lastName: '', email: '' };

/** Right column: the selected company and its members. */
export function CompanyDetail({
  company,
  onChanged,
}: {
  company: CompanyRow;
  /** Called after a change, so the list reloads its counters. */
  onChanged: () => void;
}) {
  const { user } = useAuth();
  const site = user?.sites.find((s) => s.id === company.siteId);
  const [members, setMembers] = useState<MemberRow[] | null>(null);
  const [version, setVersion] = useState(0);
  const [adding, setAdding] = useState(false);
  const [newMember, setNewMember] = useState(EMPTY_MEMBER);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listMembers(company.id)
      .then((page) => !cancelled && setMembers(page.elements))
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [company.id, version]);

  async function addMember(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await createMember(company.id, newMember);
      setMessage(`${newMember.firstName} ${newMember.lastName} a été ajouté(e).`);
      setNewMember(EMPTY_MEMBER);
      setAdding(false);
      setVersion((v) => v + 1);
      onChanged();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function removeMember(member: MemberRow) {
    const name = `${member.firstName} ${member.lastName}`;
    if (
      !window.confirm(`Retirer ${name} de ${company.companyName} ? Son historique est conservé.`)
    ) {
      return;
    }
    setError(null);
    try {
      await deactivateMember(member.id);
      setMessage(`${name} a été retiré(e).`);
      setVersion((v) => v + 1);
      onChanged();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <Panel className={styles.detail} aria-label={`Société ${company.companyName}`}>
      <div className={styles.detailHeader}>
        <CompanyBadge name={company.companyName} active size="large" />
        <div className={styles.detailTitles}>
          <h2>{company.companyName}</h2>
          <div className={styles.tags}>
            <Tag tone={CONTRACT_TONES[company.contractType]}>
              {CONTRACT_LABELS[company.contractType]}
            </Tag>
            {company.officeNumber && <Tag tone="outline">Bureau {company.officeNumber}</Tag>}
            {site && <Tag tone="outline">{site.name.replace(/^Startup Village\s+/i, '')}</Tag>}
          </div>
        </div>
        <Button size="small" onClick={() => setEditing(true)}>
          <Icon name="pencil" size={16} />
          Modifier
        </Button>
      </div>

      <dl className={styles.facts}>
        <div>
          <dt>Email</dt>
          <dd>{company.email}</dd>
        </div>
        <div>
          <dt>Téléphone</dt>
          <dd>{company.phone ?? '—'}</dd>
        </div>
        <div>
          <dt>Matricule fiscal</dt>
          <dd>{company.taxId}</dd>
        </div>
      </dl>

      {message && <Alert tone="success">{message}</Alert>}
      {error && <Alert>{error}</Alert>}

      <div className={styles.membersHeader}>
        <h3>
          {members ? members.length : '…'} membre{members?.length === 1 ? '' : 's'}
        </h3>
        {!adding && (
          <Button size="small" onClick={() => setAdding(true)}>
            <Icon name="plus" size={16} />
            Ajouter
          </Button>
        )}
      </div>

      {adding && (
        <form className={styles.memberForm} onSubmit={addMember}>
          <div className={styles.memberFields}>
            <Field
              label="Prénom"
              required
              value={newMember.firstName}
              onChange={(e) => setNewMember({ ...newMember, firstName: e.target.value })}
            />
            <Field
              label="Nom"
              required
              value={newMember.lastName}
              onChange={(e) => setNewMember({ ...newMember, lastName: e.target.value })}
            />
          </div>
          <Field
            label="Email"
            type="email"
            icon="email"
            required
            value={newMember.email}
            onChange={(e) => setNewMember({ ...newMember, email: e.target.value })}
          />
          <div className={styles.formActions}>
            <Button
              onClick={() => {
                setAdding(false);
                setNewMember(EMPTY_MEMBER);
              }}
            >
              Annuler
            </Button>
            <Button type="submit" variant="primary" disabled={busy}>
              <Icon name="check" size={16} />
              Ajouter le membre
            </Button>
          </div>
        </form>
      )}

      <ul className={styles.members}>
        {members?.map((member) => (
          <li key={member.id}>
            <div className={table.person}>
              <Avatar firstName={member.firstName} lastName={member.lastName} />
              <div>
                <b>
                  {member.firstName} {member.lastName}
                </b>
                <small>{member.email}</small>
              </div>
            </div>
            <span className={member.pendingCount > 0 ? styles.memberPending : table.muted}>
              {member.pendingCount > 0
                ? `${member.pendingCount} courrier${member.pendingCount > 1 ? 's' : ''}`
                : 'Aucun'}
            </span>
            <button
              type="button"
              className={table.iconButton}
              aria-label={`Retirer ${member.firstName} ${member.lastName}`}
              title="Retirer ce membre"
              onClick={() => removeMember(member)}
            >
              <Icon name="cross" size={16} />
            </button>
          </li>
        ))}
        {members?.length === 0 && !adding && (
          <li className={table.muted}>
            Aucun membre. Sans membre, le courrier est adressé à toute la société.
          </li>
        )}
      </ul>

      {editing && (
        <EditCompanyModal
          open
          company={company}
          onClose={() => setEditing(false)}
          onSaved={(text) => {
            setEditing(false);
            setMessage(text);
            onChanged();
          }}
        />
      )}
    </Panel>
  );
}
