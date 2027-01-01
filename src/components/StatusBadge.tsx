import type { ReactNode } from 'react';
import { Badge } from '../ui/shadcn/badge.tsx';
import { stateNames } from '../shared/statusSummary.ts';

type Variant = 'default' | 'healthy' | 'attention' | 'destructive' | 'info';

// Every monitoring state maps to one shadcn Badge variant.
const variants: Record<string, Variant> = {
  operational: 'healthy',
  online: 'healthy',
  delivered: 'healthy',
  resolved: 'healthy',
  down: 'destructive',
  offline: 'destructive',
  failed: 'destructive',
  degraded: 'attention',
  warning: 'attention',
  attention: 'attention',
  pending: 'attention',
  queued: 'attention',
  investigating: 'attention',
  identified: 'attention',
  maintenance: 'info',
  monitoring: 'info',
};

export function StatusBadge({
  state,
  children,
}: {
  state: string;
  children?: ReactNode;
}) {
  return (
    <Badge variant={variants[state] ?? 'default'} dot>
      {children ?? stateNames[state] ?? state}
    </Badge>
  );
}

// A word only when something is wrong. Healthy items carry no badge, as on
// Monitors; screen readers still hear the state.
export function ProblemBadge({
  state,
  children,
}: {
  state: string;
  children?: ReactNode;
}) {
  return state === 'operational' || state === 'online' ? (
    <span className="sr-only">{children ?? stateNames[state] ?? state}</span>
  ) : (
    <StatusBadge state={state}>{children}</StatusBadge>
  );
}
