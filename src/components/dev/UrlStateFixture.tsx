/**
 * Test fixture for the URL-fragment state feature (plan W3-STATE / W3-GA-URL).
 * Rendered ONLY by src/pages/dev-fixtures/[fixture].astro, which builds no
 * page outside `astro dev`, so none of this reaches production. The
 * Playwright privacy test (tests/url-state-privacy.spec.ts) drives it: a real
 * calculator page may not enable URL state until the W3-ROLL branches bind
 * each tool.
 *
 * It mirrors how a calculator will bind: SliderInputs by id, a select and a
 * checkbox through the hooks, the restore notice, a result that is withheld
 * while a field failed to restore, a Share control and a Reset button.
 */
import { useState } from 'react';
import SliderInput from '../ui/SliderInput';
import ShareButton from '../ui/ShareButton';
import UrlRestoreNotice from '../ui/UrlRestoreNotice';
import {
  UrlStateProvider,
  useUrlBool,
  useUrlEnum,
  useUrlRestoreStatus,
  getShareableUrl,
  clearRestoreOutcomes,
} from '../../lib/url-state';

const REGIONS = ['england', 'scotland'] as const;

function Fixture() {
  const [salary, setSalary] = useState(35000);
  const [pension, setPension] = useState(5);
  const [region, setRegion] = useUrlEnum('fx-region', 'england', REGIONS, { label: 'Region' });
  const [loan, setLoan] = useUrlBool('fx-loan', false, { label: 'Student loan' });
  const { blocked } = useUrlRestoreStatus();
  const [shared, setShared] = useState('');

  return (
    <div className="max-w-md space-y-4" data-testid="fixture">
      <SliderInput id="fx-salary" label="Salary" value={salary} min={0} max={200000} step={1000} textMax={1000000} onChange={setSalary} />
      <SliderInput id="fx-pension" label="Pension" value={pension} min={0} max={100} step={1} suffix="%" onChange={setPension} />
      <label className="block text-sm font-medium">
        Region
        <select
          value={region}
          onChange={(e) => setRegion(e.target.value as (typeof REGIONS)[number])}
          className="mt-1 block h-11 w-full rounded-lg border border-neutral-200 px-3 text-base"
        >
          {REGIONS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" checked={loan} onChange={(e) => setLoan(e.target.checked)} />
        Student loan
      </label>
      <UrlRestoreNotice />
      <output data-testid="result" className="block tabular-nums">
        {blocked ? 'No result' : `Salary ${salary}, pension ${pension}, region ${region}, loan ${loan ? 'yes' : 'no'}`}
      </output>
      <div className="flex gap-2">
        <button type="button" data-testid="share" onClick={() => setShared(getShareableUrl())} className="rounded-lg border border-neutral-200 px-3 py-2 text-sm">
          Show share link
        </button>
        <button
          type="button"
          data-testid="reset"
          onClick={() => {
            setSalary(35000);
            setPension(5);
            setRegion('england');
            setLoan(false);
            clearRestoreOutcomes();
          }}
          className="rounded-lg border border-neutral-200 px-3 py-2 text-sm"
        >
          Reset
        </button>
      </div>
      <div>
        <ShareButton toolSlug="fixture" toolName="URL state fixture" />
      </div>
      <output data-testid="share-url" className="block break-all text-sm">
        {shared}
      </output>
      <a id="same-site-link" href="/about/" className="text-sm text-primary-600 underline">
        Same-site link
      </a>
    </div>
  );
}

export default function UrlStateFixture() {
  return (
    <UrlStateProvider enabled toolSlug="fixture">
      <Fixture />
    </UrlStateProvider>
  );
}
