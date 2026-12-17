'use client';

import { useState, type FormEvent } from 'react';
import { deactivateCompany, updateCompany, type CompanyRow } from '@/services/companiesService';
import type { ContractType } from '@/shared/constants/enums';
import { CONTRACT_LABELS } from '@/shared/constants/labels';
import { Icon } from '@/shared/icons/Icon';
import { Alert, Button, Field, Modal, SegmentedControl } from '@/shared/ui';
import styles from './companies.module.css';

const CONTRACT_OPTIONS = (Object.keys(CONTRACT_LABELS) as ContractType[]).map((value) => ({
  value,
  label: CONTRACT_LABELS[value],
}));

/** "Modifier la société" window: details, contract, and deactivation. */
export function EditCompanyModal({
  open,
  company,
  onClose,
  onSaved,
}: {
  open: boolean;
  company: CompanyRow;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [form, setForm] = useState({
    companyName: company.companyName,
    taxId: company.taxId,
    email: company.email,
    phone: company.phone ?? '',
    officeNumber: company.officeNumber ?? '',
    contractType: company.contractType,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await updateCompany(company.id, {
        ...form,
        phone: form.phone || undefined,
        officeNumber: form.officeNumber || undefined,
      });
      onSaved('La société a été mise à jour.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function deactivate() {
    if (
      !window.confirm(
        `Désactiver ${company.companyName} ? Elle n'apparaîtra plus à la réception. Son historique est conservé.`,
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      await deactivateCompany(company.id);
      onSaved(`${company.companyName} a été désactivée.`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      icon="pencil"
      title="Modifier la société"
      subtitle="Chaque modification est tracée dans le journal d'audit"
    >
      <form className={styles.modalForm} onSubmit={save}>
        <Field
          label="Nom de la société"
          icon="building"
          required
          minLength={2}
          value={form.companyName}
          onChange={(e) => setForm({ ...form, companyName: e.target.value })}
        />
        <div className={styles.twoColumns}>
          <Field
            label="Matricule fiscal"
            icon="document"
            required
            minLength={3}
            value={form.taxId}
            onChange={(e) => setForm({ ...form, taxId: e.target.value })}
          />
          <Field
            label="Bureau"
            icon="pin"
            value={form.officeNumber}
            onChange={(e) => setForm({ ...form, officeNumber: e.target.value })}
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
          <Field
            label="Email de contact"
            type="email"
            icon="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <Field
            label="Téléphone"
            icon="phone"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
        </div>
        {error && <Alert>{error}</Alert>}
        <div className={styles.modalFooter}>
          <button type="button" className={styles.dangerLink} onClick={deactivate} disabled={busy}>
            <Icon name="trash" size={16} />
            Désactiver la société
          </button>
          <div className={styles.formActions}>
            <Button onClick={onClose}>Annuler</Button>
            <Button type="submit" variant="primary" disabled={busy}>
              <Icon name="check" size={16} />
              Enregistrer
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
