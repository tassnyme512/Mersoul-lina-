'use client';

import { useEffect, useState } from 'react';
import { chargerIndicateurs, type Indicateurs } from '@/services/tableauDeBordService';
import { useSite } from '@/shared/auth/SiteProvider';
import { Icone } from '@/shared/icones/Icone';
import { Alerte, Bouton, EnTetePage, Panneau } from '@/shared/ui';
import { telechargerCsv } from '@/shared/utils/csv';
import { Histogramme, Repartition, type Serie } from './Graphiques';
import { Classement, LigneATraiter, exporterIndicateurs, nomCourt } from './communs';
import { PageTableauDeBord } from './PageTableauDeBord';
import styles from './tableau-de-bord.module.css';

const DATE_LONGUE = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
/** Couleur fixe par site (jamais selon le rang) : Tunis indigo, La Charguia lavande. */
const COULEURS_SITES = ['var(--ml-indigo)', 'var(--ml-lavender)', '#7c7fd6', '#d0d1fb'];

const virgule = (valeur: number) => valeur.toLocaleString('fr-FR', { maximumFractionDigits: 1 });

/** Super admin : « Tous les sites » montre la vue globale, un site précis montre son tableau de bord. */
export function EcranVueGlobale() {
  const { siteSelectionne } = useSite();
  return siteSelectionne === 'tous' ? (
    <PageVueGlobale />
  ) : (
    <PageTableauDeBord siteId={siteSelectionne} />
  );
}

/** Vue globale (US-09, DASH-05) : les sites côte à côte. */
function PageVueGlobale() {
  const { choisirSite } = useSite();
  const [i, setIndicateurs] = useState<Indicateurs | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [aujourdHui] = useState(() => DATE_LONGUE.format(new Date()));

  useEffect(() => {
    let annule = false;
    chargerIndicateurs()
      .then((d) => !annule && setIndicateurs(d))
      .catch((e: Error) => !annule && setErreur(e.message));
    return () => {
      annule = true;
    };
  }, []);

  const sites = i?.parSite ?? [];
  const couleur = (code: string) => {
    const index = (i?.sites ?? []).findIndex((s) => s.code === code);
    return COULEURS_SITES[index % COULEURS_SITES.length];
  };
  const series: Serie[] = sites.map((s) => ({
    cle: s.code,
    libelle: nomCourt(s.nom),
    couleur: couleur(s.code),
  }));
  const jours = i?.volume.parJour.slice(-14) ?? [];
  const inactifs = i?.aTraiter.comptesInactifs ?? [];
  const sitesParDefaut = sites.filter((s) => s.delaisParDefaut);
  const nomsInactifs = inactifs.slice(0, 2).map((u) => `${u.prenom} ${u.nom}`);
  const autres = inactifs.length - nomsInactifs.length;

  return (
    <div className={styles.page}>
      <EnTetePage
        titre="Vue globale"
        sousTitre={`Tous les sites · ${aujourdHui}`}
        actions={
          <Bouton
            variante="secondaire"
            disabled={!i}
            onClick={() =>
              i &&
              telechargerCsv(`vue-globale-${i.genereLe.slice(0, 10)}.csv`, exporterIndicateurs(i))
            }
          >
            <Icone nom="telecharger" /> Exporter en CSV
          </Bouton>
        }
      />

      {erreur && <Alerte>{erreur}</Alerte>}

      <div className={styles.ligneChiffres}>
        <Panneau className={`${styles.heros} ${styles.herosCompact}`}>
          <h2 className={styles.herosTitre}>Courriers en attente · tous les sites</h2>
          <p className={styles.herosLigne}>
            <span className={styles.herosChiffre}>{i?.enAttente.total ?? '—'}</span>
            <span>dont {i?.enAttente.plusDe7Jours ?? 0} de plus de 7 jours</span>
          </p>
          <Repartition
            parts={sites.map((s, index) => ({
              cle: s.code,
              libelle: nomCourt(s.nom),
              valeur: s.enAttente,
              couleur: index % 2 ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.55)',
            }))}
          />
          <div className={styles.herosPied}>
            {sites.map((s) => (
              <span key={s.code}>
                {nomCourt(s.nom)} <b>{s.enAttente}</b>
              </span>
            ))}
          </div>
        </Panneau>

        <Panneau className={styles.carte}>
          <h2 className={styles.carteTitre}>Volume reçu</h2>
          <p className={styles.chiffre}>
            {i?.volume.total30Jours ?? '—'}
            <span>courriers</span>
          </p>
          <p className={styles.detail}>
            30 jours · {sites.map((s) => `${nomCourt(s.nom)} ${s.volume30Jours}`).join(', ')}
          </p>
        </Panneau>

        <Panneau className={styles.carte}>
          <h2 className={styles.carteTitre}>Temps moyen de retrait</h2>
          <p className={styles.chiffre}>
            {i?.retrait.tempsMoyenHeures != null ? Math.round(i.retrait.tempsMoyenHeures) : '—'}
            <span>
              {i?.retrait.tempsMoyenHeures != null && Math.round(i.retrait.tempsMoyenHeures) < 2
                ? 'heure'
                : 'heures'}
            </span>
          </p>
          <p className={styles.detail}>
            {sites
              .map(
                (s) =>
                  `${nomCourt(s.nom)} ${s.tempsMoyenRetraitHeures != null ? `${Math.round(s.tempsMoyenRetraitHeures)} h` : '—'}`,
              )
              .join(' · ')}
          </p>
        </Panneau>

        <Panneau className={styles.carte}>
          <h2 className={styles.carteTitre}>Taux d’incident</h2>
          <p className={styles.chiffre}>
            {i?.incidents.taux != null ? virgule(i.incidents.taux) : '—'}
            <span>%</span>
          </p>
          <p className={styles.detail}>
            {i?.incidents.nombre30Jours ?? 0} incident
            {(i?.incidents.nombre30Jours ?? 0) > 1 ? 's' : ''} pour {i?.volume.total30Jours ?? 0}{' '}
            courriers (30 jours)
          </p>
        </Panneau>
      </div>

      <div className={styles.ligneMilieuGlobal}>
        <Panneau className={styles.carte}>
          <h2 className={styles.titreSection}>Comparaison des sites</h2>
          <div className={styles.tableauDefilant}>
            <table className={styles.tableau}>
              <thead>
                <tr>
                  <th>Site</th>
                  <th>Agents</th>
                  <th>En attente</th>
                  <th>&gt; 7 jours</th>
                  <th>Retrait moyen</th>
                  <th>Incidents</th>
                  <th>État</th>
                </tr>
              </thead>
              <tbody>
                {sites.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <span className={styles.site}>
                        <span className={styles.siteCode}>{s.code.slice(0, 2)}</span>
                        <b>{nomCourt(s.nom)}</b>
                      </span>
                    </td>
                    <td>{s.agents}</td>
                    <td>
                      <b>{s.enAttente}</b>
                    </td>
                    <td>{s.plusDe7Jours}</td>
                    <td>
                      {s.tempsMoyenRetraitHeures != null
                        ? `${Math.round(s.tempsMoyenRetraitHeures)} h`
                        : '—'}
                    </td>
                    <td>{s.tauxIncident != null ? `${virgule(s.tauxIncident)} %` : '—'}</td>
                    <td>
                      <span className={styles.etat} data-etat={s.etat}>
                        {s.etat === 'NORMAL' ? 'Normal' : 'Délais à surveiller'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={styles.note}>
            « Délais à surveiller » : au moins un quart des courriers en attente ont plus de 7
            jours.
          </p>
          <div className={styles.liensSites}>
            {sites.map((s) => (
              <Bouton key={s.id} variante="secondaire" onClick={() => choisirSite(s.id)}>
                <Icone nom="chevronDroite" /> Voir {nomCourt(s.nom)}
              </Bouton>
            ))}
          </div>
        </Panneau>

        <Panneau className={styles.carte}>
          <div className={styles.carteEntete}>
            <h2 className={styles.titreSection}>Sociétés par volume</h2>
            <span className={styles.note}>tous les sites · 30 jours</span>
          </div>
          <Classement societes={i?.societes ?? []} />
        </Panneau>
      </div>

      <div className={styles.ligneMilieuGlobal}>
        <Panneau className={styles.carte}>
          <div className={styles.carteEntete}>
            <h2 className={styles.titreSection}>Volume reçu par jour</h2>
            <ul className={styles.legendeLigne}>
              {series.map((s) => (
                <li key={s.cle}>
                  <i style={{ background: s.couleur }} /> {s.libelle}
                </li>
              ))}
            </ul>
          </div>
          {i && (
            <Histogramme
              jours={jours.map((j) => j.jour)}
              series={series}
              valeur={(index, code) => jours[index].parSite[code] ?? 0}
            />
          )}
        </Panneau>

        <Panneau className={styles.carte}>
          <h2 className={styles.titreSection}>À traiter</h2>
          <ul className={styles.aTraiter}>
            <LigneATraiter
              icone="personne"
              ton="indigo"
              texte={
                <b>
                  {inactifs.length} compte{inactifs.length > 1 ? 's' : ''} inactif
                  {inactifs.length > 1 ? 's' : ''} depuis 30 jours
                </b>
              }
              sousTexte={
                inactifs.length
                  ? `${nomsInactifs.join(', ')}${autres > 0 ? ` · ${autres} autre${autres > 1 ? 's' : ''}` : ''}`
                  : 'Tout le monde s’est connecté récemment'
              }
              action="Voir"
              lien="/administration"
            />
            {sitesParDefaut.map((s) => (
              <LigneATraiter
                key={s.id}
                icone="outils"
                ton="indigo"
                texte={<b>Délais de {nomCourt(s.nom)} par défaut</b>}
                sousTexte="Aucun réglage propre au site"
                action="Régler"
                lien="/administration"
              />
            ))}
            <LigneATraiter
              icone="retour"
              ton="danger"
              texte={
                <b>
                  {i?.aTraiter.retoursAValider ?? 0} retour
                  {(i?.aTraiter.retoursAValider ?? 0) > 1 ? 's' : ''} à valider
                </b>
              }
              sousTexte={`${i?.aTraiter.alertes ?? 0} alerte(s) J+10 · ${i?.aTraiter.emailsEnEchec ?? 0} email(s) non envoyé(s)`}
              action="Voir"
              lien="/relances"
            />
          </ul>
        </Panneau>
      </div>
    </div>
  );
}
