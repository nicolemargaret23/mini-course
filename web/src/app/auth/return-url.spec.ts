import { safeReturnUrl } from './return-url';

describe('safeReturnUrl', () => {
  it.each(['/', '/courses/7', '/courses/7?tab=files#posts', '/courses/7/edit'])(
    'keeps the site path "%s"',
    (url) => expect(safeReturnUrl(url)).toBe(url),
  );

  it.each([
    ['nothing', null],
    ['undefined', undefined],
    ['a number', 7],
    ['an empty string', ''],
    ['another site', 'https://evil.example/steal'],
    ['a protocol-relative address', '//evil.example'],
    ['a slash and backslash', '/\\evil.example'],
    ['a backslash later in the path', '/a\\b'],
    ['a javascript: address', 'javascript:alert(1)'],
    ['a path without the leading slash', 'courses/7'],
    ['a line break', '/courses/7\n/evil'],
    ['the login page (it would loop)', '/login?returnUrl=%2F'],
    ['the register page', '/register'],
  ])('turns %s into "/"', (_name, value) => expect(safeReturnUrl(value)).toBe('/'));

  it('does not mistake a course called "login" for the login page', () => {
    expect(safeReturnUrl('/loginfo')).toBe('/loginfo');
  });
});
