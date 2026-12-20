'use client';

import { useEffect, useState } from 'react';
import {
  searchCompanies,
  searchMembers,
  type Company,
  type MemberWithCompany,
} from '@/services/referenceDataService';
import { Icon } from '@/shared/icons/Icon';
import { Avatar, Field } from '@/shared/ui';
import { CompanyChooser } from './CompanyChooser';
import { isEmail, type Recipient } from './recipient';
import { Step } from './Step';
import styles from './reception.module.css';

interface RecipientPickerProps {
  siteId: string;
  recipient: Recipient | null;
  onChange: (recipient: Recipient | null) => void;
}

interface Results {
  members: MemberWithCompany[];
  companies: Company[];
}

/** A new person, prefilled with what was typed in the search (an email, or a first and last name). */
function newPerson(search: string): Recipient {
  const text = search.trim();
  const [firstName = '', ...rest] = isEmail(text) ? [] : text.split(/\s+/);
  return {
    kind: 'typed',
    email: isEmail(text) ? text.toLowerCase() : '',
    firstName,
    lastName: rest.join(' '),
    company: null,
    movedFrom: null,
  };
}

/**
 * Step 3: who the mail is for (REC-05). One search on the whole site, by name or email.
 * The person does not have to be registered: the receptionist can type them, or say they changed company.
 */
export function RecipientPicker({ siteId, recipient, onChange }: RecipientPickerProps) {
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<Results | null>(null);

  // Search 250 ms after the last keystroke (avoids one request per letter).
  useEffect(() => {
    const text = search.trim();
    if (recipient || text.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      Promise.all([searchMembers(siteId, text), searchCompanies(siteId, text)])
        .then(([members, companies]) => {
          if (!cancelled) setResults({ members: members.elements, companies: companies.elements });
        })
        .catch(() => !cancelled && setResults({ members: [], companies: [] }));
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search, siteId, recipient]);

  function changeSearch(text: string) {
    setSearch(text);
    setResults(null);
    if (recipient) onChange(null);
  }

  const showResults = !recipient && search.trim().length >= 2;
  const nothingFound = results && results.members.length === 0 && results.companies.length === 0;

  return (
    <Step number={3} title="Pour qui est ce courrier ?">
      <Field
        label="Nom, prénom ou email du destinataire"
        icon="search"
        value={search}
        onChange={(e) => changeSearch(e.target.value)}
        placeholder="Ex. : Karim, ines.kammoun@gmail.com, Bdaya"
        autoComplete="off"
        autoFocus
        role="combobox"
        aria-expanded={showResults}
      />

      {showResults && (
        <div className={styles.recipients} role="listbox" aria-label="Destinataires trouvés">
          {results?.members.map((member) => (
            <button
              key={member.id}
              type="button"
              role="option"
              aria-selected={false}
              className={styles.recipientOption}
              onClick={() => onChange({ kind: 'member', member })}
            >
              <Avatar firstName={member.firstName} lastName={member.lastName} />
              <span>
                <b>
                  {member.firstName} {member.lastName}
                </b>
                <small>
                  {member.company.companyName} · {member.email}
                </small>
              </span>
            </button>
          ))}
          {results?.companies.map((company) => (
            <button
              key={company.id}
              type="button"
              role="option"
              aria-selected={false}
              className={styles.recipientOption}
              onClick={() => onChange({ kind: 'company', company })}
            >
              <Avatar
                firstName={company.companyName}
                lastName={company.companyName.split(' ')[1] ?? ''}
              />
              <span>
                <b>Toute la société {company.companyName}</b>
                <small>Le premier membre qui passe peut retirer</small>
              </span>
            </button>
          ))}
          {nothingFound && <div className={styles.empty}>Aucune personne ni société trouvée.</div>}
          <button
            type="button"
            className={`${styles.recipientOption} ${nothingFound ? styles.addFirst : styles.add}`}
            onClick={() => onChange(newPerson(search))}
          >
            <Icon name="plus" size={20} />
            <span>
              <b>Nouveau destinataire</b>
              <small>Il sera ajouté à sa société en validant le courrier</small>
            </span>
          </button>
        </div>
      )}

      {recipient?.kind === 'member' && (
        <>
          <Selected
            firstName={recipient.member.firstName}
            lastName={recipient.member.lastName}
            detail={`${recipient.member.company.companyName} · ${recipient.member.email}`}
          />
          <div className={`${styles.recipientBox} ${styles.moveBox}`}>
            <b>Il travaille ailleurs maintenant ?</b>
            <button
              type="button"
              className={styles.moveButton}
              onClick={() =>
                onChange({
                  kind: 'typed',
                  email: recipient.member.email,
                  firstName: recipient.member.firstName,
                  lastName: recipient.member.lastName,
                  company: null,
                  movedFrom: recipient.member,
                })
              }
            >
              Oui, il a changé de société
            </button>
          </div>
        </>
      )}

      {recipient?.kind === 'company' && (
        <Selected
          firstName={recipient.company.companyName}
          lastName={recipient.company.companyName.split(' ')[1] ?? ''}
          title={`Toute la société ${recipient.company.companyName}`}
          detail="Le premier membre qui passe peut retirer le courrier"
        />
      )}

      {recipient?.kind === 'typed' && recipient.movedFrom && (
        <>
          <Selected
            firstName={recipient.firstName}
            lastName={recipient.lastName}
            detail={recipient.email}
            oldCompany={recipient.movedFrom.company.companyName}
          />
          <div className={`${styles.recipientBox} ${styles.moveBox}`}>
            <CompanyChooser
              siteId={siteId}
              value={recipient.company}
              exclude={recipient.movedFrom.company.id}
              onChange={(company) => onChange({ ...recipient, company })}
            />
            {recipient.company && (
              <p className={styles.moveNote}>
                <Icon name="send" size={16} />
                <span>
                  {recipient.firstName} {recipient.lastName} sera déplacé de{' '}
                  <b>{recipient.movedFrom.company.companyName}</b> vers{' '}
                  <b>{recipient.company.companyName}</b>. Ses anciens courriers restent chez{' '}
                  {recipient.movedFrom.company.companyName}.
                </span>
              </p>
            )}
            <button
              type="button"
              className={styles.linkButton}
              onClick={() => onChange({ kind: 'member', member: recipient.movedFrom! })}
            >
              Non, il n&apos;a pas changé de société
            </button>
          </div>
        </>
      )}

      {recipient?.kind === 'typed' && !recipient.movedFrom && (
        <div className={`${styles.recipientBox} ${styles.newBox}`}>
          <div className={styles.newHead}>
            <Icon name="plus" size={18} />
            <b>Nouveau destinataire</b>
            <small>ajouté à la base en validant le courrier</small>
          </div>
          <div className={styles.newFields}>
            <Field
              label="Email"
              type="email"
              value={recipient.email}
              onChange={(e) => onChange({ ...recipient, email: e.target.value })}
              placeholder="prenom.nom@exemple.com"
              autoComplete="off"
            />
            <Field
              label="Prénom"
              value={recipient.firstName}
              onChange={(e) => onChange({ ...recipient, firstName: e.target.value })}
              maxLength={80}
            />
            <Field
              label="Nom"
              value={recipient.lastName}
              onChange={(e) => onChange({ ...recipient, lastName: e.target.value })}
              maxLength={80}
            />
          </div>
          <CompanyChooser
            siteId={siteId}
            value={recipient.company}
            onChange={(company) => onChange({ ...recipient, company })}
          />
        </div>
      )}
    </Step>
  );
}

/** The chosen recipient, in a green card. */
function Selected({
  firstName,
  lastName,
  title,
  detail,
  oldCompany,
}: {
  firstName: string;
  lastName: string;
  title?: string;
  detail: string;
  oldCompany?: string;
}) {
  return (
    <div className={styles.selected}>
      <Avatar firstName={firstName} lastName={lastName} />
      <span>
        <b>{title ?? `${firstName} ${lastName}`}</b>
        <small>
          {detail}
          {oldCompany && (
            <>
              {' · '}
              <s>{oldCompany}</s>
            </>
          )}
        </small>
      </span>
      <Icon name="check" size={22} thickness={2.6} />
    </div>
  );
}
