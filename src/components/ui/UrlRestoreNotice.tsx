/**
 * Tells the visitor when figures from a link or another page did not arrive
 * exactly (plan W3-STATE; external review follow-up 14 Dec 2026).
 *
 * - `failed`: the input is named and the visitor is told to enter it again.
 *   The calculator withholds its result (useUrlRestoreStatus().blocked) until
 *   the field is corrected, so a default is never presented as their answer.
 * - `adjusted`: the number in the link was outside what the input accepts (or
 *   needed rounding); the notice shows the value in the link and the value used.
 *   Distinct from an exact restore, which shows nothing.
 *
 * Render one per calculator, near the inputs, inside the UrlStateProvider:
 *   <UrlRestoreNotice />
 *
 * Nothing is rendered (and no live region exists) until there is something to
 * say, so the page keeps a single live region, the headline result, until
 * then (A11Y-PERF-03). When it appears it is announced politely as a status.
 * Excluded from PDF export. Precision Instrument surface: 1px border,
 * rounded-lg, the amber warning tokens already used for calculator notes.
 */
import { useUrlRestoreStatus, type RestoreOutcome } from '../../lib/url-state';

export interface UrlRestoreNoticeProps {
  className?: string;
}

const number = new Intl.NumberFormat('en', { maximumFractionDigits: 6 });

function formatNumber(n: number | undefined): string {
  return n === undefined ? '' : number.format(n);
}

function joinNames(items: readonly RestoreOutcome[]): string {
  const names = items.map((o) => o.label);
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export default function UrlRestoreNotice({ className = '' }: UrlRestoreNoticeProps) {
  const { failed, adjusted } = useUrlRestoreStatus();
  if (failed.length === 0 && adjusted.length === 0) return null;
  return (
    <div
      role="status"
      data-pdf-hide
      data-url-restore-notice
      className={`rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-800 ${className}`.trim()}
    >
      {failed.length > 0 && (
        <p>
          <strong className="font-semibold">Your figures didn&rsquo;t carry over.</strong> Please enter these again: {joinNames(failed)}.
          The result stays hidden until you do.
        </p>
      )}
      {adjusted.length > 0 && (
        <ul className={`${failed.length > 0 ? 'mt-2 ' : ''}space-y-1`}>
          {adjusted.map((o) => (
            <li key={o.key}>
              <strong className="font-semibold">{o.label}</strong> was{' '}
              <span className="tabular-nums">{formatNumber(o.original)}</span> in the link. We used{' '}
              <span className="tabular-nums">{formatNumber(o.adjusted)}</span>, the nearest value this calculator accepts.
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
