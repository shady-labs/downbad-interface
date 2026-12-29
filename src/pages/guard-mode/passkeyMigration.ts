import type { AdminOverview } from '../../shared/contracts.ts';

type Evidence = Pick<
  AdminOverview['users'][number],
  'passkey_status' | 'legacy_login'
>;

export function passkeyLabel(row: Evidence) {
  if (row.passkey_status === 'migrated') return 'Migrated';
  if (row.passkey_status === 'pending') return 'Pending';
  return 'Unknown';
}

export function migrationSummary(accounts: readonly Evidence[]) {
  let migrated = 0,
    pending = 0,
    latest = 0;
  for (const account of accounts) {
    if (account.passkey_status === 'migrated') migrated++;
    if (account.passkey_status === 'pending') pending++;
    latest = Math.max(latest, account.legacy_login ?? 0);
  }
  const total = accounts.length;
  // Rounding up must never signal completion while an account is outstanding.
  const percent = total ? Math.floor((100 * migrated) / total) : null;
  return {
    total,
    migrated,
    pending,
    unknown: total - migrated - pending,
    percent,
    latest,
  };
}
