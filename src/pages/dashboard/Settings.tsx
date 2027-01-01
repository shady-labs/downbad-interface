import type { Request } from '../../shared/http.ts';
import { usePreferences } from '../../shared/preferences.ts';
import { Heading } from '../../components/layout.tsx';
import { Passkeys } from '../login/Passkeys.tsx';
import { Button } from '../../ui/shadcn/button.tsx';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../ui/shadcn/card.tsx';
import { ToggleGroup, ToggleGroupItem } from '../../ui/shadcn/toggle-group.tsx';

// Account settings: how you sign in, how times read, and the rare legacy
// claim last. Organization and Integrations sit beside it in the settings list.
export default function AccountSettings({
  request,
  direct,
  claim,
}: {
  request: Request;
  /** False in the demo and in a God Mode visit, which have no account of their own. */
  direct: boolean;
  claim(): void;
}) {
  return (
    <>
      <Heading
        title="Account"
        description="How you sign in and how times read"
      />
      <Card role="region" aria-labelledby="sign-in-title">
        <CardHeader>
          <CardTitle id="sign-in-title" className="m-0">
            Sign-in methods
          </CardTitle>
        </CardHeader>
        <CardContent>
          {direct ? (
            <Passkeys request={request} />
          ) : (
            <CardDescription className="m-0">
              Sign-in methods belong to a signed-in account.
            </CardDescription>
          )}
        </CardContent>
      </Card>
      <Card role="region" aria-labelledby="preferences-title">
        <CardHeader>
          <CardTitle id="preferences-title" className="m-0">
            Preferences
          </CardTitle>
        </CardHeader>
        <CardContent>
          <TimesSwitch />
        </CardContent>
      </Card>
      {direct && (
        <Card role="region" aria-labelledby="legacy-title">
          <CardContent className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 below-28rem:grid-cols-[minmax(0,1fr)]">
            <div className="grid min-w-0 gap-0.5">
              <CardTitle id="legacy-title" className="m-0">
                Legacy project
              </CardTitle>
              <CardDescription className="m-0 text-xs">
                Projects made before accounts open with their original key.
                Claim one to add it to your account.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="tertiary"
              size="sm"
              className="justify-self-end below-28rem:justify-self-start"
              onClick={claim}
            >
              Claim with a key
            </Button>
          </CardContent>
        </Card>
      )}
    </>
  );
}

function TimesSwitch() {
  const times = usePreferences((state) => state.times);
  const setTimes = usePreferences((state) => state.setTimes);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 below-28rem:grid-cols-[minmax(0,1fr)]">
      <div className="grid min-w-0 gap-0.5">
        <span
          id="times-switch-label"
          className="text-[.8125rem] font-semibold text-text"
        >
          Times
        </span>
        <p id="times-switch-hint" className="m-0 text-xs text-muted">
          Dates and exact times everywhere in the dashboard. Saved in this
          browser.
        </p>
      </div>
      <ToggleGroup
        type="single"
        value={times}
        onValueChange={(value) => {
          if (value === 'utc' || value === 'local') setTimes(value);
        }}
        aria-labelledby="times-switch-label"
        aria-describedby="times-switch-hint"
      >
        <ToggleGroupItem value="utc">UTC</ToggleGroupItem>
        <ToggleGroupItem value="local">Local</ToggleGroupItem>
      </ToggleGroup>
    </div>
  );
}
