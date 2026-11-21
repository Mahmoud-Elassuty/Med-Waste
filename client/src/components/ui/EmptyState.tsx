import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { IconProp } from '@fortawesome/fontawesome-svg-core';
import type { ReactNode } from 'react';

/** Centered empty content with an optional icon and action. */
export function EmptyState({ icon, title, description, action }: { icon?: IconProp; title: string; description: string; action?: ReactNode }) {
  return <div className="grid justify-items-center gap-3 px-6 py-10 text-center">{icon && <FontAwesomeIcon icon={icon} className="text-2xl text-teal-700" aria-hidden="true" />}<h3 className="font-display text-2xl text-ink-900">{title}</h3><p className="max-w-md text-sm leading-6 text-slate-500">{description}</p>{action}</div>;
}
