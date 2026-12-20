import { Icon } from '../icons/Icon';
import { PageHeader } from './PageHeader';
import { Panel } from './Panel';

interface ComingSoonScreenProps {
  title: string;
  /** What the screen will make possible. */
  description: string;
  /** Roadmap task that will build it (docs/ROADMAP.md). */
  task: number;
}

/** Placeholder page: navigation already works, the content comes with a later task. */
export function ComingSoonScreen({ title, description, task }: ComingSoonScreenProps) {
  return (
    <>
      <PageHeader title={title} subtitle={description} />
      <Panel style={{ display: 'flex', alignItems: 'center', gap: 14, padding: 28 }}>
        <Icon name="tools" size={22} color="var(--ml-primary)" />
        <span style={{ fontSize: 15, color: 'var(--ml-text-on-glass)' }}>
          Cet écran sera construit à la tâche {task} de la feuille de route.
        </span>
      </Panel>
    </>
  );
}
