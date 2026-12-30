// Agent installation commands, the machine enrollment scripts and the signed release pins.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createPublicKey, verify } from 'node:crypto';
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, posix } from 'node:path';
import test from 'node:test';
import release from '../src/shared/agent-release.json' with { type: 'json' };
import {
  installCommand,
  installOptions,
  suggestedSystem,
  updateCommand,
} from '../src/pages/dashboard/infrastructure/installation.ts';
import { updatePolicy } from '../src/pages/dashboard/infrastructure/updatePolicy.ts';

const shellInstaller = 'src/server/installers/machine.sh';
const powershellInstaller = 'src/server/installers/machine.ps1';

const origin = 'https://pilot.example';
const code = 'ovi_' + 'a'.repeat(43);
const form = new FormData();
form.set('docker', 'on');
form.set(
  'checks',
  'api http://127.0.0.1:8000/health\ndb tcp://192.168.0.2:5432',
);
const options = installOptions(form);

/** Output captured on a failed `execFileSync` call with `encoding: 'utf8'`. */
type ExecFailure = Error & { stdout: string; stderr: string };

// ── Installation and update commands ──────────────────────────────────────────

test('server OS selection and Linux shell compatibility', () => {
  assert.equal(suggestedSystem('Win32'), 'windows');
  assert.equal(suggestedSystem('MacIntel'), 'darwin');
  assert.equal(suggestedSystem('Linux x86_64'), 'linux');
  const cmd = installCommand('linux', origin, code, options);
  assert.match(cmd, /install\.sh' \| OVERLINE_URL=/);
  assert.ok(
    cmd.endsWith(
      " OVERLINE_DOCKER=1 OVERLINE_CHECKS='" + btoa(options.checks) + "' sh",
    ),
  );
  assert.throws(() => installCommand('linux', origin, undefined, options));
  assert.throws(() =>
    installCommand('windows', 'http://example.com', code, options),
  );
});

test('desktop commands pin both architectures and encode checks as data', () => {
  for (const platform of ['windows', 'darwin'] as const) {
    const cmd = installCommand(platform, origin, code, options);
    assert.ok(
      cmd.includes(release.version + '/downbad-agent-' + platform + '-'),
    );
    for (const digest of Object.values(release.hashes[platform]))
      assert.ok(cmd.includes(digest));
    assert.equal(cmd.split('\n').length, 1);
    assert.equal(cmd.match(/[a-f0-9]{64}/g)?.length, 2);
    assert.ok(!cmd.includes('127.0.0.1'));
    const data = cmd.match(/'(eyJ[A-Za-z0-9+/=]+)'/)?.[1];
    assert.ok(data);
    assert.deepEqual(JSON.parse(atob(data)) as unknown, {
      origin,
      code,
      ...options,
      docker: platform === 'darwin',
    });
    if (platform === 'windows') {
      assert.match(cmd, /WindowsBuiltInRole\]::Administrator/);
      assert.match(cmd, /Get-FileHash.*\| & \$f install/);
      assert.doesNotMatch(cmd, /OVERLINE_URL=|\bsh\b/);
    } else {
      assert.match(cmd, /shasum .*\.\/agent install/);
    }
  }
  const invalid = new FormData();
  invalid.set('checks', 'web https://example.com');
  assert.throws(() => installOptions(invalid));
});

test('existing machines get a pinned one-liner without an enrollment code or workspace data', () => {
  for (const platform of ['linux', 'darwin', 'windows'] as const)
    for (const action of ['enable', 'apply'] as const) {
      const cmd = updateCommand(platform, action);
      assert.equal(cmd.split('\n').length, 1);
      assert.ok(
        cmd.includes(release.base + '/downbad-agent-' + platform + '-'),
      );
      for (const hash of Object.values(release.hashes[platform]))
        assert.ok(cmd.includes(hash));
      assert.doesNotMatch(
        cmd,
        /ovi_|ova_|OVERLINE|\benroll\b|\.\/agent install/,
      );
      assert.ok(cmd.includes('updates ' + action));
      if (platform === 'windows') {
        assert.match(
          cmd,
          /WindowsBuiltInRole\]::Administrator.*Get-FileHash.*throw 'Agent checksum mismatch'.*& \$f updates/,
        );
      } else {
        assert.match(
          cmd,
          /set -eu;.*curl .*sha.* -c -; chmod 700 agent; .\/agent updates/,
        );
        assert.equal(
          execFileSync('sh', ['-n', '-c', cmd], { encoding: 'utf8' }),
          '',
        );
      }
    }
  assert.match(
    updateCommand('linux', 'enable', true),
    /updates enable linux\)$/,
  );
  assert.match(updateCommand('darwin', 'apply', true), /updates apply\)$/);
});

test('update policy validates stable pins, monotonic versions and bounded overnight UTC windows', () => {
  const data = new FormData();
  assert.deepEqual(updatePolicy(data), {
    automatic: false,
    pin: '',
    windowUTC: '',
  });
  data.set('automatic', 'on');
  data.set('pin', 'v1.10.0');
  data.set('from', '23:58');
  data.set('until', '00:03');
  assert.deepEqual(updatePolicy(data, 'v1.9.9'), {
    automatic: true,
    pin: 'v1.10.0',
    windowUTC: '23:58-00:03',
  });
  assert.throws(() => updatePolicy(data), /report/);
  data.set('pin', 'latest');
  assert.throws(() => updatePolicy(data, release.version), {
    message: 'Use a stable version such as ' + release.version + '.',
  });
  for (const pin of [
    'v1.0.0',
    'v1.4.01',
    'v1.4.1-rc.0',
    'latest',
    '1.4.0',
    'v1000000.0.0',
  ]) {
    data.set('pin', pin);
    assert.throws(() => updatePolicy(data, 'v1.4.0'));
  }
  data.set('pin', 'v1.4.0');
  for (const until of ['00:02', '23:58', '24:00', '0:22', '', '10:62']) {
    data.set('until', until);
    assert.throws(() => updatePolicy(data, 'v1.4.0'));
  }
});

test('a corrupt migration download is never executed', () => {
  for (const platform of ['linux', 'darwin'] as const) {
    const fake = [
      'uname() { if [ "$1" = -s ]; then echo ' +
        (platform === 'linux' ? 'Linux' : 'Darwin') +
        '; else echo x86_64; fi; }',
      'curl() { echo "echo executed" >agent; }',
      'sha256sum() { shasum -a 256 "$@"; }',
    ].join('\n');
    assert.throws(
      () =>
        execFileSync(
          'sh',
          ['-c', fake + '\n' + updateCommand(platform, 'enable')],
          { encoding: 'utf8', stdio: 'pipe' },
        ),
      (err: ExecFailure) => {
        assert.match(err.stdout + err.stderr, /FAILED/);
        assert.doesNotMatch(err.stdout + err.stderr, /executed/);
        return true;
      },
    );
  }
});

// ── Machine enrollment scripts ────────────────────────────────────────────────

test('automatic enrollment uses the same desktop pins as manual installation', () => {
  for (const os of ['windows', 'darwin'] as const) {
    const cmd = installCommand(
      os,
      'https://example.org',
      'ovi_' + 'a'.repeat(43),
      { checks: '', docker: false },
    );
    const script = readFileSync(
      os === 'windows' ? powershellInstaller : shellInstaller,
      'utf8',
    );
    const pins = cmd.match(/v[0-9]+[.][0-9]+[.][0-9]+|[a-f0-9]{64}/g);
    assert.ok(pins);
    for (const value of pins) assert.ok(script.includes(value));
  }
});

test(
  'shell installer checks approval, checksum, service and first report',
  { skip: process.platform === 'win32' },
  (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'machine-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const stub = (name: string, body: string) =>
      writeFileSync(join(dir, name), '#!/bin/sh\n' + body, { mode: 0o700 });
    stub(
      'uname',
      'case "$1" in -s) echo "$OS";; -m) echo arm64;; *) echo test-host;; esac',
    );
    stub('id', 'echo 501');
    stub(
      'docker',
      'case "$1" in info) exit 0;; context) echo unix:///test;; container) exit 1;; inspect) echo true;; esac',
    );
    stub(
      'launchctl',
      'test -e "$HOME/installed" || exit 1; echo "state = running"',
    );
    stub('sleep', 'exit 0');
    for (const name of ['sha256sum', 'shasum'])
      stub(name, 'cat >/dev/null; test "$MODE" != mismatch');
    stub(
      'curl',
      `
    case "$*" in
      *authorization/start*) echo '{"id":"00000000-0000-4000-8000-000000000001","verifier":"${'a'.repeat(43)}","code":"11112222"}';;
      *authorization/poll*)
        grep -q 'verifier' || exit 1
        if [ "$MODE" = deny ]; then echo '{"state":"deny"}'
        elif [ -f "$HOME/installed" ]; then echo '{"state":"reported"}'
        else echo '{"state":"install","install":"ovi_${'b'.repeat(43)}"}'; fi;;
      *) for path in "$@"; do :; done
        printf '%s\\n' '#!/bin/sh' 'touch "$HOME/installed"' >"$path";;
    esac`,
    );
    for (const OS of ['Linux', 'Darwin'])
      for (const MODE of ['deny', 'mismatch', 'approve']) {
        const result = spawnSync('sh', [shellInstaller], {
          encoding: 'utf8',
          timeout: 5000,
          env: { OS, MODE, HOME: dir, PATH: dir + ':/usr/bin:/bin' },
        });
        assert.equal(
          result.status === 0,
          MODE === 'approve',
          OS + MODE + result.stderr,
        );
        assert.equal(
          result.stdout.includes('First report confirmed'),
          MODE === 'approve',
        );
        assert.doesNotMatch(result.stdout + result.stderr, /ovi_|a{43}/);
        rmSync(join(dir, 'installed'), { force: true });
      }
  },
);

test('all native download pins match the independently trusted release signature', () => {
  const raw = Buffer.from(
    'NGtk7y4nPrziWr48Qk5ur/PPiY+gLv2p1xixeSMsLLs=',
    'base64',
  );
  const key = createPublicKey({
    format: 'jwk',
    key: { kty: 'OKP', crv: 'Ed25519', x: raw.toString('base64url') },
  });
  const sums = readFileSync('tests/fixtures/releases/SHA256SUMS', 'utf8');
  const signature = Buffer.from(
    readFileSync('tests/fixtures/releases/SHA256SUMS.sig', 'utf8').trim(),
    'base64',
  );
  assert.ok(
    verify(
      null,
      Buffer.from('downbad-agent\n' + release.version + '\n' + sums),
      key,
      signature,
    ),
  );
  assert.equal(
    release.base,
    'https://github.com/shady-labs/downbad-agent/releases/download/' +
      release.version,
  );
  const pins = sums.trim().split('\n');
  const helper = readFileSync(shellInstaller, 'utf8');
  const installers = pins.filter((line) => line.endsWith('  install.sh'));
  assert.equal(installers.length, 1);
  const digest = installers[0]?.split(' ')[0];
  assert.ok(digest);
  assert.match(digest, /^[a-f0-9]{64}$/);
  assert.ok(helper.includes(release.base + '/install.sh'));
  assert.ok(helper.includes(digest + '  $dir/install'));
  for (const platform of ['windows', 'darwin', 'linux'] as const)
    for (const cpu of ['amd64', 'arm64'] as const) {
      const name =
        'downbad-agent-' +
        platform +
        '-' +
        cpu +
        (platform === 'windows' ? '.exe' : '');
      assert.ok(pins.includes(release.hashes[platform][cpu] + '  ' + name));
    }
});

test('the Windows CI check reads installer files that exist', () => {
  // CI runs this script only on Windows; catch moved paths in the regular test job.
  const file = 'scripts/rehearse/windows-enrollment.ps1';
  const script = readFileSync(file, 'utf8');
  const paths = [...script.matchAll(/\$PSScriptRoot\/([^"']+)/g)].map((match) =>
    posix.join(posix.dirname(file), match[1] ?? ''),
  );
  assert.ok(paths.length > 0);
  for (const path of paths) assert.ok(existsSync(path), path);
});
