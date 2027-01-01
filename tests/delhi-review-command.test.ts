import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  probePlatforms,
  probeRelease,
  probeReviewCommand,
  type ProbePlatform,
} from '../src/pages/delhi/flow.ts';

test('review commands use the signed release for every supported probe', () => {
  for (const platform of Object.keys(probePlatforms) as ProbePlatform[]) {
    const { directory, filename } = probeRelease(platform);
    const command = probeReviewCommand(platform);
    assert.ok(command.includes(directory + filename));
    assert.match(probePlatforms[platform].sha256, /^[a-f0-9]{64}$/);
    assert.ok(command.includes(probePlatforms[platform].sha256));
    assert.match(
      command,
      platform === 'windows'
        ? /& \$probe review-customer-scope/
        : /"\$probe" review-customer-scope/,
    );
    assert.doesNotMatch(command, /probe-worker|sudo/);
  }
});

test(
  'Linux and macOS review run the checked temporary copy only',
  { skip: process.platform === 'win32' },
  (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'probe-review-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const fixture = '#!/bin/sh\nprintf "ran %s\\n" "$1"\n';
    writeFileSync(join(dir, 'fixture'), fixture);
    writeFileSync(
      join(dir, 'curl'),
      '#!/bin/sh\nfor output do :; done\ncp "$REVIEW_FIXTURE" "$output"\n',
      { mode: 0o700 },
    );
    const env = {
      ...process.env,
      PATH: dir + ':' + process.env.PATH,
      TMPDIR: dir,
      REVIEW_FIXTURE: join(dir, 'fixture'),
    };
    const options = { env, encoding: 'utf8' as const, timeout: 5000 };
    for (const platform of ['linux-amd64', 'darwin-arm64'] as const) {
      const command = probeReviewCommand(platform);
      const digest = createHash('sha256').update(fixture).digest('hex');
      const good = command.replace(probePlatforms[platform].sha256, digest);
      const result = spawnSync('sh', ['-c', good], options);
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, /ran review-customer-scope/);
      const bad = spawnSync('sh', ['-c', command], options);
      assert.equal(bad.status, 1, bad.stderr);
      assert.doesNotMatch(bad.stdout, /ran review-customer-scope/);
      assert.deepEqual(readdirSync(dir).sort(), ['curl', 'fixture']);
    }
  },
);

test(
  'Windows review PowerShell stops on a checksum mismatch',
  { skip: process.platform !== 'win32' },
  () => {
    const result = spawnSync(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        `function Invoke-WebRequest {
  param([switch]$UseBasicParsing, [string]$Uri, [string]$OutFile)
  [IO.File]::WriteAllText($OutFile, 'invalid probe fixture')
}
try {
  & ([scriptblock]::Create($env:REVIEW_COMMAND))
  throw 'Review did not stop.'
} catch {
  if ($_.Exception.Message -ne 'Probe checksum mismatch.') { throw }
  Write-Output 'Checksum rejected'
  exit 0
}`,
      ],
      {
        env: { ...process.env, REVIEW_COMMAND: probeReviewCommand('windows') },
        encoding: 'utf8',
        timeout: 10000,
      },
    );
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /Checksum rejected/);
  },
);
