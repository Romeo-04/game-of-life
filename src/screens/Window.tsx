import type { ReactNode } from 'react';
import { Icon, type IconName } from './icons';

interface Props {
  /** The id of the title. The window is a region with the title as its name. */
  id?: string;
  title: ReactNode;
  icon: IconName;
  /** A name for a window whose heading is not the title, as the boss with its own name. */
  label?: string;
  className?: string;
  /** Shows at the right of the title, as a count or a short state. */
  note?: ReactNode;
  /** A scene that starts in this window uses its place. */
  panel?: boolean;
  children: ReactNode;
}

/** One game window: a tab with the title, then the content. */
export function Window({ id, title, icon, label, className, note, panel, children }: Props) {
  const Tab = label ? 'span' : 'h2';
  return (
    <section className={className ? `win ${className}` : 'win'} aria-labelledby={label ? undefined : id} aria-label={label} data-panel={panel || undefined}>
      <header className="win-head">
        <Tab className="win-tab" id={id}><Icon name={icon} />{title}</Tab>
        {note}
      </header>
      {children}
    </section>
  );
}
