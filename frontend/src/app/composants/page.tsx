'use client';

import { useState } from 'react';
import { StatutCourrier } from '@/shared/constants/enums';
import {
  Alerte,
  Avatar,
  Bouton,
  Champ,
  ControleSegmente,
  EnTetePage,
  Logo,
  Panneau,
  PastilleStatut,
} from '@/shared/ui';

/**
 * Catalogue des composants de la charte, pour l'équipe : http://localhost:3000/composants
 * On vérifie ici qu'un composant ressemble à la maquette avant de l'utiliser dans un écran.
 */
export default function Page() {
  const [periode, setPeriode] = useState<'7' | '30'>('7');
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
      <EnTetePage
        titre="Composants"
        sousTitre="Catalogue de la charte graphique (DESIGN.md)."
        actions={<Bouton variante="primaire">Action principale</Bouton>}
      />

      <Panneau>
        <h2 style={{ fontSize: 19 }}>Logo</h2>
        <div style={section}>
          <Logo />
          <Panneau sombre style={{ padding: 16 }}>
            <Logo variante="clair" taille={46} tailleNom={24} />
          </Panneau>
        </div>
      </Panneau>

      <Panneau>
        <h2 style={{ fontSize: 19 }}>Boutons</h2>
        <div style={section}>
          <Bouton variante="primaire">Primaire</Bouton>
          <Bouton variante="sombre">Sombre</Bouton>
          <Bouton>Secondaire</Bouton>
          <Bouton taille="petite">Petit</Bouton>
          <Bouton variante="primaire" disabled>
            Désactivé
          </Bouton>
        </div>
      </Panneau>

      <Panneau>
        <h2 style={{ fontSize: 19 }}>Champs</h2>
        <div style={{ ...section, alignItems: 'flex-start' }}>
          <div style={{ flex: '1 1 280px' }}>
            <Champ libelle="Email" icone="email" placeholder="prenom.nom@startupvillage.tn" />
          </div>
          <div style={{ flex: '1 1 280px' }}>
            <Champ
              libelle="Numéro de suivi"
              defaultValue="RR123"
              erreur="Un recommandé exige un numéro de suivi."
            />
          </div>
        </div>
      </Panneau>

      <Panneau>
        <h2 style={{ fontSize: 19 }}>Statuts de courrier</h2>
        <div style={section}>
          {Object.values(StatutCourrier).map((statut) => (
            <PastilleStatut key={statut} statut={statut} />
          ))}
        </div>
      </Panneau>

      <Panneau>
        <h2 style={{ fontSize: 19 }}>Contrôle segmenté, avatars, alerte</h2>
        <div style={section}>
          <ControleSegmente
            libelle="Période"
            valeur={periode}
            onChange={setPeriode}
            options={[
              { valeur: '7', libelle: '7 jours' },
              { valeur: '30', libelle: '30 jours' },
            ]}
          />
          <Avatar prenom="Tasnim" nom="Soussi" />
          <Avatar prenom="Ahmed" nom="Mensi" />
          <Avatar prenom="Rania" nom="Ayari" />
          <Avatar prenom="Nadia" nom="Khelifi" />
        </div>
        <div style={{ marginTop: 14 }}>
          <Alerte>Email ou mot de passe incorrect.</Alerte>
        </div>
      </Panneau>
    </main>
  );
}
