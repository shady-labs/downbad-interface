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
        {/* Each method is a small labelled section under the card's title. */}
        <CardContent className="grid gap-5 [&_h3]:m-0 [&_h3]:text-sm [&_h3]:font-semibold">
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
          <CardHeader>
            <CardTitle id="legacy-title" className="m-0">
              Legacy project
            </CardTitle>
            <CardDescription className="m-0">
              Projects made before accounts open with their original key. Claim
              one to add it to your account.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button type="button" size="sm" onClick={claim}>
              Claim with a legacy key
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
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-1">
        <span
          id="times-switch-label"
          className="mr-2 min-w-14 text-sm font-semibold text-text"
        >
          Times
        </span>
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
      <p id="times-switch-hint" className="hint m-0">
        Dates and exact times everywhere in the dashboard. Saved in this
        browser.
      </p>
    </div>
  );
}
