import { isLocale, type Locale } from './i18n';

/**
 * The account's language is shared by login and every 2earl app (login DESIGN §4.31): a language
 * chosen here, in login or in any other app is every app's. login keeps it; this site reads it on
 * each page of a signed-in person and saves a choice made here. Both fail soft: if login can't be
 * asked, this browser's cookie decides, as before.
 */
interface LocaleRpc {
  accountLocale?(userId: string): Promise<string | null>;
  setAccountLocale?(userId: string, locale: string): Promise<boolean>;
}

export async function readAccountLocale(binding: unknown, uid: string): Promise<Locale | null> {
  try {
    const login = binding as LocaleRpc | undefined;
    if (typeof login?.accountLocale !== 'function') return null;
    const locale = await login.accountLocale(uid);
    return isLocale(locale) ? locale : null;
  } catch {
    return null;
  }
}

export async function saveAccountLocale(
  binding: unknown,
  uid: string,
  locale: Locale,
): Promise<void> {
  try {
    const login = binding as LocaleRpc | undefined;
    if (typeof login?.setAccountLocale === 'function') await login.setAccountLocale(uid, locale);
  } catch {
    // The choice still holds here (cookie); login learns it next time.
  }
}

/**
 * Where "Sign out" goes once this site's session has ended: login's sign-out screen, which asks
 * whether to sign out of only this site, of every 2earl app in this browser, or everywhere.
 */
export function loginSignOutUrl(loginOrigin: string, clientId: string, home: string): string {
  const url = new URL('/oidc/logout', loginOrigin);
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('post_logout_redirect_uri', home);
  return url.toString();
}
