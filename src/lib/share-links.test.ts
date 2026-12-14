import { describe, it, expect, vi, afterEach } from 'vitest';
import { linkCarriesFigures, socialShareUrls, stripFragment, type SocialPlatform } from './share-links';
import {
  decodeNumberDetailed,
  encodeNumber,
  getShareableUrl,
  registerUrlField,
  resetUrlStateForTests,
  SHARE_LINK_NOTICE,
} from './url-state';
import { createFakeBrowser } from './url-state-test-env';

const PAGE = 'https://www.calcrun.com/tools/income-and-planning/salary-uk/';
const TEXT = 'Check out this UK Salary Calculator from CalcRun';
const PLATFORMS: SocialPlatform[] = ['twitter', 'facebook', 'linkedin', 'reddit'];

afterEach(() => {
  vi.unstubAllGlobals();
  resetUrlStateForTests();
});

describe('social share URLs', () => {
  it('never carry the fragment or the figures, whatever URL they are given', () => {
    const withFigures = `${PAGE}#uk-salary=41237&uk-pension=0`;
    const urls = socialShareUrls(withFigures, TEXT);
    for (const platform of PLATFORMS) {
      const url = urls[platform];
      expect(url, platform).not.toContain('#');
      expect(url, platform).not.toContain('%23');
      expect(url, platform).not.toContain('41237');
      expect(url, platform).not.toContain('uk-salary');
      expect(url, platform).toContain(encodeURIComponent(PAGE));
    }
  });

  it('are exactly what the control built before URL state existed, for a page with no figures', () => {
    const url = encodeURIComponent(PAGE);
    const text = encodeURIComponent(TEXT);
    expect(socialShareUrls(PAGE, TEXT)).toEqual({
      twitter: `https://twitter.com/intent/tweet?text=${text}&url=${url}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${url}`,
      linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
      reddit: `https://www.reddit.com/submit?url=${url}&title=${text}`,
    });
  });

  it('strips an anchor too: a provider is given the page, not a position in it', () => {
    expect(stripFragment(`${PAGE}#faq`)).toBe(PAGE);
    expect(stripFragment(PAGE)).toBe(PAGE);
  });
});

describe('Copy link and the notice', () => {
  function bound(href: string) {
    resetUrlStateForTests();
    const b = createFakeBrowser(href);
    vi.stubGlobal('window', b.window);
    return b;
  }

  it('carries the fragment only when URL state is enabled and bound, and then the notice applies', () => {
    bound(`${PAGE}?utm_source=x`);
    // Nothing bound (URL state disabled): the bare page, no notice
    expect(getShareableUrl()).toBe(PAGE);
    expect(linkCarriesFigures(getShareableUrl())).toBe(false);

    registerUrlField({ key: 'uk-salary', decode: (raw) => decodeNumberDetailed(raw), apply: () => {}, current: () => encodeNumber(41237) });
    registerUrlField({ key: 'uk-pension', decode: (raw) => decodeNumberDetailed(raw), apply: () => {}, current: () => encodeNumber(0) });
    const link = getShareableUrl();
    expect(link).toBe(`${PAGE}#uk-salary=41237&uk-pension=0`);
    expect(linkCarriesFigures(link)).toBe(true);
    expect(SHARE_LINK_NOTICE).toBe('Anyone with this link can see the figures you entered.');
    // ...while the social URLs built from the very same link stay clean
    for (const url of Object.values(socialShareUrls(link, TEXT))) {
      expect(url).not.toMatch(/#|%23|41237/);
    }
  });

  it('an anchor or an unrelated fragment is not "figures"', () => {
    expect(linkCarriesFigures(`${PAGE}#faq`)).toBe(false);
    expect(linkCarriesFigures(PAGE)).toBe(false);
    expect(linkCarriesFigures(`${PAGE}#:~:text=a=b`)).toBe(false);
    expect(linkCarriesFigures(`${PAGE}#a=1`)).toBe(true);
  });
});
