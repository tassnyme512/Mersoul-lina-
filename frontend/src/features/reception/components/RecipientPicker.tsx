'use client';

import { useEffect, useState } from 'react';
import {
  companyMembers,
  searchCompanies,
  type Member,
  type Company,
} from '@/services/referenceDataService';
import { Icon } from '@/shared/icons/Icon';
import { Avatar, Field, Chip } from '@/shared/ui';
import { Step } from './Step';
import styles from './reception.module.css';

const CONTRACT_LABELS = {
  PRIVATE_OFFICE: 'Bureau privé',
  OPEN_SPACE: 'Open space',
  DOMICILIATION: 'Domiciliation',
};

interface RecipientPickerProps {
  siteId: string;
  company: Company | null;
  memberId: string | null;
  onCompany: (company: Company | null) => void;
  /** null = mail addressed to the whole company. */
  onMember: (member: Member | null) => void;
}

/** Step 3: company then recipient member, with autocomplete (REC-05). */
export function RecipientPicker({
  siteId,
  company,
  memberId,
  onCompany,
  onMember,
}: RecipientPickerProps) {
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<Company[]>([]);
  const [members, setMembers] = useState<Member[]>([]);

  // Company search 250 ms after the last keystroke (avoids one request per letter).
  useEffect(() => {
    const text = search.trim();
    if (company || text.length < 2) return;
    const timer = setTimeout(() => {
      searchCompanies(siteId, text)
        .then((page) => setResults(page.elements))
        .catch(() => setResults([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [search, siteId, company]);

  // Members of the chosen company.
  useEffect(() => {
    if (!company) return;
    let cancelled = false;
    companyMembers(company.id)
      .then((page) => !cancelled && setMembers(page.elements))
      .catch(() => !cancelled && setMembers([]));
    return () => {
      cancelled = true;
    };
  }, [company]);

  function selectCompany(choices: Company) {
    onCompany(choices);
    onMember(null);
    setSearch(choices.companyName);
    setResults([]);
  }

  function changeSearch(text: string) {
    setSearch(text);
    if (company) {
      onCompany(null);
      onMember(null);
      setMembers([]);
    }
  }

  const showResults = !company && search.trim().length >= 2;

  return (
    <Step number={3} title="Pour qui ?">
      <div className={styles.twoColumns}>
        <div>
          <Field
            label="Société"
            icon="building"
            value={search}
            onChange={(e) => changeSearch(e.target.value)}
            placeholder="Tapez au moins 2 lettres"
            autoComplete="off"
            role="combobox"
            aria-expanded={showResults}
          />
          {showResults && (
            <div className={styles.results} role="listbox" aria-label="Sociétés trouvées">
              {results.length === 0 && (
                <div className={styles.empty}>Aucune société trouvée sur ce site.</div>
              )}
              {results.map((result) => (
                <button
                  key={result.id}
                  type="button"
                  role="option"
                  aria-selected={false}
                  className={styles.result}
                  onClick={() => selectCompany(result)}
                >
                  <Avatar
                    firstName={result.companyName}
                    lastName={result.companyName.split(' ')[1] ?? ''}
                  />
                  <span>
                    <b>{result.companyName}</b>{' '}
                    <small>· {CONTRACT_LABELS[result.contractType]}</small>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className={styles.legend} style={{ marginBottom: 8 }}>
            Membre destinataire
          </div>
          {!company ? (
            <div className={styles.note} style={{ marginTop: 0 }}>
              <Icon name="person" size={16} />
              Choisissez d&apos;abord la société.
            </div>
          ) : (
            <div className={styles.chips} role="group" aria-label="Membre destinataire">
              {members.map((member) => (
                <Chip
                  key={member.id}
                  active={memberId === member.id}
                  onClick={() => onMember(member)}
                >
                  {member.firstName} {member.lastName}
                </Chip>
              ))}
              <Chip active={memberId === null} onClick={() => onMember(null)}>
                Toute la société
              </Chip>
            </div>
          )}
        </div>
      </div>
    </Step>
  );
}
