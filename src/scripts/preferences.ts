/** what the visitor asked the browser for */
export const calm = matchMedia('(prefers-reduced-motion: reduce)');

interface Connection {
  saveData?: boolean;
  effectiveType?: string;
}
const connection = (navigator as Navigator & { connection?: Connection }).connection;

/** nothing should move or download by itself */
export const wantsQuiet = () => calm.matches || Boolean(connection?.saveData) || /2g/.test(connection?.effectiveType ?? '');
