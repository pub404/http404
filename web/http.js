export const MAX_BYTES = 10 * 1024 * 1024;
export const TIMEOUT_MS = 30000;

export function isBinary(contentType) {
  const textual = /text|json|xml|javascript|form-urlencoded|svg|yaml|csv/i;
  return Boolean(contentType) && !textual.test(contentType);
}
