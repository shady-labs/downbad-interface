import { useCallback, useState } from 'react';
import { cliCommands } from '../../../shared/cli.ts';
import { cliAvailable } from '../../../shared/http.ts';
import { useResource } from '../../../shared/useResource.ts';
import { CodeSnippet } from '../../../components/forms.tsx';
import { Button } from '../../../ui/shadcn/button.tsx';
import { Card, CardTitle } from '../../../ui/shadcn/card.tsx';
import { Alert, AlertDescription } from '../../../ui/shadcn/alert.tsx';
import {
  ToggleGroup,
  ToggleGroupItem,
} from '../../../ui/shadcn/toggle-group.tsx';
import {
  Collapsible,
  CollapsibleContent,
  DisclosureTrigger,
} from '../../../ui/shadcn/collapsible.tsx';

function Installer({ demo, windows }: { demo: boolean; windows: boolean }) {
  const load = useCallback(
    async (signal: AbortSignal) => !demo && cliAvailable(windows, signal),
    [windows, demo],
  );
  const { data, error, refresh, status } = useResource(load, 0);
  if (data)
    return (
      <CodeSnippet
        code={windows ? cliCommands.powershell : cliCommands.shell}
      />
    );
  if (demo) return <p>Demo · Sign in to check installer availability.</p>;
  if (status === 'loading' && !error)
    return <p role="status">Checking installer…</p>;
  return (
    <Alert variant="attention" role="status">
      <AlertDescription className="flex flex-wrap items-center gap-2 text-text">
        Signed installer unavailable. Use the manual build below.
        <Button variant="secondary" size="sm" onClick={refresh}>
          Check again
        </Button>
      </AlertDescription>
    </Alert>
  );
}

export function CLI({
  demo,
  assistant,
}: {
  demo: boolean;
  assistant?: string;
}) {
  const [windows, setWindows] = useState(() =>
    /Windows/i.test(navigator.userAgent),
  );
  const install = (
    <>
      <ToggleGroup
        type="single"
        aria-label="Operating system"
        value={windows ? 'windows' : 'unix'}
        onValueChange={(value) => {
          if (value) setWindows(value === 'windows');
        }}
      >
        <ToggleGroupItem value="unix">macOS / Linux</ToggleGroupItem>
        <ToggleGroupItem value="windows">Windows</ToggleGroupItem>
      </ToggleGroup>
      <p>
        {windows
          ? 'PowerShell 7.4+'
          : 'Shell with curl and sha256sum or shasum'}{' '}
        · Detects x64 (amd64) or ARM64. Review the script before running it.
      </p>
      <p>
        Use an authenticated GitHub CLI with <code>gh attestation verify</code>{' '}
        support.
      </p>
      <Installer key={String(windows)} demo={demo} windows={windows} />
      <Collapsible>
        <DisclosureTrigger className="w-full justify-start">
          Manual build
        </DisclosureTrigger>
        <CollapsibleContent className="grid gap-3">
          <p>
            Use Git and Go 1.27.5 or newer. Automatic Go toolchain selection may
            download the required version. With GOTOOLCHAIN=local, install it
            first. Review the checkout before installing.
          </p>
          <CodeSnippet code={cliCommands.manual} />
        </CollapsibleContent>
      </Collapsible>
    </>
  );
  if (assistant)
    return (
      <div className="dev-tools">
        {install}
        <p>
          Check that <code>downbad version</code> runs before connecting{' '}
          {assistant}. Add the installation directory to PATH if needed.
        </p>
      </div>
    );
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,23rem),1fr))] gap-4 below-34rem:gap-0">
      <Card className="dev-tools px-5">
        <CardTitle>1 · Install the CLI</CardTitle>
        {install}
      </Card>
      <Card className="dev-tools px-5">
        <CardTitle>2 · Verify and connect</CardTitle>
        <p>
          Add <code>$HOME/.local/bin</code> to PATH, or your Go bin directory
          for manual builds. Expect the published release version from the
          signed installer or dev for a local build. Check the{' '}
          <a href="/source/cli/releases">release</a>.
        </p>
        <CodeSnippet code={cliCommands.verify} />
        <p>
          Open the login link from your terminal. Select one project, check the
          permissions and enter your terminal code. Review access under
          Connections.
        </p>
        <a href="/docs#cli">CLI guide ↗</a>
      </Card>
    </div>
  );
}
