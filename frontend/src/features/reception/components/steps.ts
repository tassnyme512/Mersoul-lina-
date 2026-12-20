import type { ModuleColor } from '@/features/navigation/menus';

/** The 5 steps of the reception, each with a color of the logo. */
export const STEPS: { label: string; color: ModuleColor }[] = [
  { label: 'Type', color: 'blue' },
  { label: 'Transporteur', color: 'yellow' },
  { label: 'Destinataire', color: 'green' },
  { label: 'Photos', color: 'pink' },
  { label: 'Emplacement', color: 'blue' },
];
