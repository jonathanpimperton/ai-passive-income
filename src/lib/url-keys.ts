/**
 * Calculator state keys (plan W3-ROLL, fragment design of 14 Dec 2026).
 *
 * A key names one calculator input inside a link's fragment:
 * `/tools/income-and-planning/salary-uk/#uk-salary=41237&uk-pension=0`.
 * Sliders use their `id` as the key unless `urlKey` says otherwise; selects,
 * toggles and lists use the key passed to `useUrlEnum` / `useUrlBool` /
 * `useUrlJson`.
 *
 * Rules
 * - APPEND-ONLY. A key that has shipped in a shared link is never renamed or
 *   re-purposed; retire it by leaving it in place with a comment.
 * - Unique across the whole site, not just per page: a published link or a
 *   homepage transfer names the key once and the receiving tool must own the
 *   same key. One section per cluster, each calculator's keys prefixed with a
 *   short tool code (`uk-`, `mort-`, ...) so two tools never collide.
 * - Shape: lower-case letters, digits and hyphens, starting with a letter,
 *   at most 40 characters (URL_KEY_PATTERN; enforced by url-keys.test.ts).
 * - A transfer link carries EVERY field explicitly, including values equal to
 *   the receiving tool's default (a preview's 0% pension must not become 5%).
 *   Build such links with buildTransferUrl() from url-state.ts.
 *
 * The W3-ROLL branches fill their cluster's section below; each entry maps a
 * key to the visible input label used in restore notices.
 */
export const URL_KEY_PATTERN = /^[a-z][a-z0-9-]{0,39}$/;

export function isValidUrlKey(key: string): boolean {
  return URL_KEY_PATTERN.test(key);
}

/** key -> human label for restore notices. */
export type UrlKeySection = Readonly<Record<string, string>>;

/* -- W3-ROLL-A: UK, TAX and PROPERTY calculators ------------------------ */
export const URL_KEYS_UK_TAX_PROP: UrlKeySection = {};

/* -- W3-ROLL-B: DEBT calculators ---------------------------------------- */
export const URL_KEYS_DEBT: UrlKeySection = {};

/* -- W3-ROLL-C: SAVE calculators ---------------------------------------- */
export const URL_KEYS_SAVE: UrlKeySection = {};

/** Every section, for the uniqueness test. */
export const URL_KEY_SECTIONS: Readonly<Record<string, UrlKeySection>> = {
  'uk-tax-prop': URL_KEYS_UK_TAX_PROP,
  debt: URL_KEYS_DEBT,
  save: URL_KEYS_SAVE,
};
