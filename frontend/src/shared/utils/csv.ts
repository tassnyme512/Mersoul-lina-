/** Télécharge un fichier CSV lisible par Excel (séparateur « ; », accents conservés). */
export function telechargerCsv(nomFichier: string, lignes: string[][]) {
  const echapper = (valeur: string) => `"${valeur.replace(/"/g, '""')}"`;
  const contenu = '﻿' + lignes.map((ligne) => ligne.map(echapper).join(';')).join('\r\n');
  const lien = document.createElement('a');
  lien.href = URL.createObjectURL(new Blob([contenu], { type: 'text/csv;charset=utf-8' }));
  lien.download = nomFichier;
  lien.click();
  URL.revokeObjectURL(lien.href);
}
