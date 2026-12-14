/** Public address of the site, without a trailing slash (works whether the env value has one or not). */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
