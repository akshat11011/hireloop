/** Only same-site paths are allowed after login ("/jobs/123"), never "//evil.com" or "https://...". */
export function safeNext(value: unknown, fallback: string) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback;
  return value;
}
