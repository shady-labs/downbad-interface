// Only parse the numeric output format from the two fixed curl commands.
// Never echo arbitrary pasted text into the shareable summary.
export function readDelhiChecks(value: string) {
  const lines = value.trim().split(/\r?\n/);
  if (value.length > 512 || lines.length !== 3) return null;
  const results = [];
  const ms = (s: string) => Math.round(Number(s) * 1000);
  for (const line of lines) {
    const match =
      /^http=(000|[1-5]\d\d) first=(\d{1,3}\.\d{1,9}) total=(\d{1,3}\.\d{1,9})$/.exec(
        line.trim(),
      );
    if (!match || Number(match[2]) > Number(match[3])) return null;
    results.push({
      status: match[1]!,
      first: ms(match[2]!),
      total: ms(match[3]!),
    });
  }
  const good = results
    .filter((r) => r.status === '200')
    .map((r) => r.total)
    .sort((a, b) => a - b);
  const summary = [
    'New Delhi · pninefive.xyz/health',
    'Time (IST), OS, connection, VPN: [fill in]',
    ...results.map(
      (r) =>
        'HTTP ' +
        r.status +
        ' · first ' +
        r.first +
        ' ms · total ' +
        r.total +
        ' ms',
    ),
    good.length === 3
      ? '3/3 HTTP 200 · median total ' + good[1] + ' ms'
      : good.length + '/3 HTTP 200 · check failures with the team',
  ].join('\n');
  return {
    results,
    good: good.length,
    median: good.length === 3 ? good[1] : null,
    summary,
  };
}
