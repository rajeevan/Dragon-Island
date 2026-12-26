// Installing the game as an app, and playing it without internet. Only on the real web page (https); elsewhere, such as inside another page, nothing happens.
let prompt = null; const listeners = new Set(), tell = () => listeners.forEach((f) => f());
/** Already opened as an app from the home screen. */
export const installed = () => matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
/** iPhones and iPads have no install button: there it goes through Share, Add to Home Screen. */
export const apple = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const online = () => (location.protocol === 'https:' || location.hostname === 'localhost') && !window.claude;
/** Whether the title screen offers to install: a button on Android and computers, a short tip on iPhone and iPad. */
export const canInstall = () => online() && !installed() && (!!prompt || apple());
/** Shows the browser's own question. Resolves to true when the game was installed. */
export async function install() { if (!prompt) return false; const p = prompt; prompt = null; tell(); p.prompt(); const { outcome } = await p.userChoice; return outcome === 'accepted'; }
export const onChange = (f) => listeners.add(f);
export function start() {
  if (!online()) return;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; tell(); });
  addEventListener('appinstalled', () => { prompt = null; tell(); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch((e) => console.warn('Offline play is not available', e));
}
