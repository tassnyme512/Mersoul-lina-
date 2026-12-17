'use client';

import { useState } from 'react';
import { MailStatus } from '@/shared/constants/enums';
import {
  Alert,
  Avatar,
  Button,
  Field,
  SegmentedControl,
  PageHeader,
  Logo,
  Panel,
  StatusBadge,
} from '@/shared/ui';

/**
 * Catalog of the design system components, for the team: http://localhost:3000/components
 * Check here that a component matches the mockup before using it in a screen.
 */
export default function Page() {
  const [period, setPeriod] = useState<'7' | '30'>('7');
  const section = {
    display: 'flex',
    flexWrap: 'wrap' as const,
    gap: 12,
    alignItems: 'center',
    marginTop: 14,
  };

  return (
    <main
      style={{
        maxWidth: 1100,
        margin: '0 auto',
        padding: 20,
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
      }}
    >
      <PageHeader
        title="Composants"
        subtitle="Catalogue de la charte graphique (DESIGN.md)."
        actions={<Button variant="primary">Action principale</Button>}
      />

      <Panel>
        <h2 style={{ fontSize: 19 }}>Logo</h2>
        <div style={section}>
          <Logo />
          <Panel dark style={{ padding: 16 }}>
            <Logo variant="light" size={46} nameSize={24} />
          </Panel>
        </div>
      </Panel>

      <Panel>
        <h2 style={{ fontSize: 19 }}>Boutons</h2>
        <div style={section}>
          <Button variant="primary">Primaire</Button>
          <Button variant="dark">Sombre</Button>
          <Button>Secondaire</Button>
          <Button size="small">Petit</Button>
          <Button variant="primary" disabled>
            Désactivé
          </Button>
        </div>
      </Panel>

      <Panel>
        <h2 style={{ fontSize: 19 }}>Champs</h2>
        <div style={{ ...section, alignItems: 'flex-start' }}>
          <div style={{ flex: '1 1 280px' }}>
            <Field label="Email" icon="email" placeholder="prenom.nom@startupvillage.tn" />
          </div>
          <div style={{ flex: '1 1 280px' }}>
            <Field
              label="Numéro de suivi"
              defaultValue="RR123"
              error="Un recommandé exige un numéro de suivi."
            />
          </div>
        </div>
      </Panel>

      <Panel>
        <h2 style={{ fontSize: 19 }}>Statuts de courrier</h2>
        <div style={section}>
          {Object.values(MailStatus).map((status) => (
            <StatusBadge key={status} status={status} />
          ))}
        </div>
      </Panel>

      <Panel>
        <h2 style={{ fontSize: 19 }}>Contrôle segmenté, avatars, alerte</h2>
        <div style={section}>
          <SegmentedControl
            label="Période"
            value={period}
            onChange={setPeriod}
            options={[
              { value: '7', label: '7 jours' },
              { value: '30', label: '30 jours' },
            ]}
          />
          <Avatar firstName="Tasnim" lastName="Soussi" />
          <Avatar firstName="Ahmed" lastName="Mensi" />
          <Avatar firstName="Rania" lastName="Ayari" />
          <Avatar firstName="Nadia" lastName="Khelifi" />
        </div>
        <div style={{ marginTop: 14 }}>
          <Alert>Email ou mot de passe incorrect.</Alert>
        </div>
      </Panel>
    </main>
  );
}
