'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createCompany, type NewMember } from '@/services/companiesService';
import { useAuth } from '@/shared/auth/AuthProvider';
import { useSite } from '@/shared/auth/SiteProvider';
import type { ContractType } from '@/shared/constants/enums';
import { CONTRACT_LABELS } from '@/shared/constants/labels';
import { Icon } from '@/shared/icons/Icon';
import { Alert, Avatar, Button, Field, PageHeader, Panel, SegmentedControl } from '@/shared/ui';
import styles from './companies.module.css';

const CONTRACT_OPTIONS = (Object.keys(CONTRACT_LABELS) as ContractType[]).map((value) => ({
  value,
  label: CONTRACT_LABELS[value],
}));

const shortName = (name: string) => name.replace(/^Startup Village\s+/i, '');

/** A member row being typed (key: stable React key). */
type MemberDraft = NewMember & { key: number };

/** "New company" screen: the company, then its members, with a summary on the right. */
export function NewCompanyPage() {
  const { user } = useAuth();
  const { selectedSite } = useSite();
  const router = useRouter();
  const sites = user?.sites ?? [];

  const [form, setForm] = useState({
    siteId: selectedSite !== 'all' ? selectedSite : (sites[0]?.id ?? ''),
    companyName: '',
    taxId: '',
    contractType: 'PRIVATE_OFFICE' as ContractType,
    officeNumber: '',
    email: '',
    phone: '',
  });
  const [members, setMembers] = useState<MemberDraft[]>([]);
  const [nextKey, setNextKey] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const siteName = shortName(sites.find((s) => s.id === form.siteId)?.name ?? '');

  function addMemberRow() {
    setMembers([...members, { key: nextKey, firstName: '', lastName: '', email: '' }]);
    setNextKey(nextKey + 1);
  }

  function changeMember(key: number, change: Partial<NewMember>) {
    setMembers(members.map((m) => (m.key === key ? { ...m, ...change } : m)));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await createCompany({
        ...form,
        officeNumber: form.officeNumber || undefined,
        phone: form.phone || undefined,
        members: members.map(({ firstName, lastName, email }) => ({ firstName, lastName, email })),
      });
      // The screen stays in memory: it is emptied for the next company.
      setForm({ ...form, companyName: '', taxId: '', officeNumber: '', email: '', phone: '' });
      setMembers([]);
      router.push('/companies');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <PageHeader
        title="Nouvelle société"
        subtitle="Deux étapes · les membres reçoivent leurs emails dès la première arrivée"
        actions={
          <Link href="/companies">
            <Button>Annuler</Button>
          </Link>
        }
      />

      <div className={styles.newLayout}>
        <div className={styles.steps}>
          <Panel className={styles.step}>
            <h2 className={styles.stepTitle}>
              <span className={styles.stepNumber}>1</span>
              La société
            </h2>
            <div className={styles.twoColumns}>
              <Field
                label="Nom de la société"
                icon="building"
                required
                minLength={2}
                placeholder="Atlas Tech"
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              />
              <Field
                label="Matricule fiscal"
                icon="document"
                required
                minLength={3}
                placeholder="1456789/A"
                value={form.taxId}
                onChange={(e) => setForm({ ...form, taxId: e.target.value })}
              />
            </div>
            <div>
              <span className={styles.legend}>Type de contrat</span>
              <SegmentedControl
                label="Type de contrat"
                options={CONTRACT_OPTIONS}
                value={form.contractType}
                onChange={(contractType) => setForm({ ...form, contractType })}
              />
            </div>
            <div className={styles.twoColumns}>
              <div>
                <span className={styles.legend}>Site</span>
                <SegmentedControl
                  label="Site"
                  options={sites.map((s) => ({ value: s.id, label: shortName(s.name) }))}
                  value={form.siteId}
                  onChange={(siteId) => setForm({ ...form, siteId })}
                />
              </div>
              <Field
                label="Bureau"
                icon="pin"
                placeholder={form.contractType === 'PRIVATE_OFFICE' ? 'B03' : 'Facultatif'}
                value={form.officeNumber}
                onChange={(e) => setForm({ ...form, officeNumber: e.target.value })}
              />
            </div>
            <div className={styles.twoColumns}>
              <Field
                label="Email de contact"
                type="email"
                icon="email"
                required
                placeholder="contact@societe.tn"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
              <Field
                label="Téléphone"
                icon="phone"
                placeholder="+216 71 000 000"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
          </Panel>

          <Panel className={styles.step}>
            <h2 className={styles.stepTitle}>
              <span className={styles.stepNumber}>2</span>
              Membres
            </h2>
            {members.length === 0 && (
              <p className={styles.hint}>
                Ajoutez les personnes qui recevront le courrier. Vous pourrez en ajouter plus tard.
              </p>
            )}
            <ul className={styles.draftMembers}>
              {members.map((member) => (
                <li key={member.key}>
                  <Avatar firstName={member.firstName || '?'} lastName={member.lastName || ' '} />
                  <Field
                    label="Prénom"
                    required
                    value={member.firstName}
                    onChange={(e) => changeMember(member.key, { firstName: e.target.value })}
                  />
                  <Field
                    label="Nom"
                    required
                    value={member.lastName}
                    onChange={(e) => changeMember(member.key, { lastName: e.target.value })}
                  />
                  <Field
                    label="Email"
                    type="email"
                    required
                    value={member.email}
                    onChange={(e) => changeMember(member.key, { email: e.target.value })}
                  />
                  <button
                    type="button"
                    className={styles.removeRow}
                    aria-label="Retirer cette ligne"
                    onClick={() => setMembers(members.filter((m) => m.key !== member.key))}
                  >
                    <Icon name="cross" size={16} />
                  </button>
                </li>
              ))}
            </ul>
            <div>
              <Button onClick={addMemberRow}>
                <Icon name="plus" size={16} />
                Ajouter un membre
              </Button>
            </div>
            <p className={styles.note}>
              <Icon name="lock" size={14} />
              Un mandataire ne peut jamais retirer un document confidentiel.
            </p>
          </Panel>
        </div>

        <aside className={styles.summary} aria-label="Récapitulatif">
          <small>Récapitulatif</small>
          <h2>{form.companyName || 'Nouvelle société'}</h2>
          <div className={styles.summaryTags}>
            <span className={styles.summaryTag}>{CONTRACT_LABELS[form.contractType]}</span>
            <span>
              {siteName}
              {form.officeNumber && ` · ${form.officeNumber}`}
            </span>
          </div>
          <dl>
            <div>
              <dt>Membres</dt>
              <dd>{members.length}</dd>
            </div>
            <div>
              <dt>Email de contact</dt>
              <dd>{form.email || '—'}</dd>
            </div>
          </dl>
          {error && <Alert>{error}</Alert>}
          <button type="submit" className={styles.summaryButton} disabled={busy}>
            <Icon name="check" size={16} />
            {busy ? 'Création…' : 'Créer la société'}
          </button>
          <p>La création est tracée dans le journal d&apos;audit.</p>
        </aside>
      </div>
    </form>
  );
}
