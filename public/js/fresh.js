// A page shown again without being loaded (Back button, tab left open for days) still runs the code of its first day.
// So when it comes back and the site has been updated since, it loads again, at the same address: same view, same profile.
const deployment = () => fetch('/access/version').then(r => r.ok ? r.json() : null).then(v => v?.id || null).catch(() => null); // offline or local: nothing
export function keepFresh() {
  const first = deployment();
  // Never under someone who is writing, or who has a photo or a message open
  const busy = () => document.querySelector('dialog[open]') || [...document.querySelectorAll('textarea, input:not([type=checkbox], [type=radio])')].some(i => i.value !== i.defaultValue);
  const check = async () => { const [a, b] = await Promise.all([first, deployment()]); if (a && b && a !== b && !busy()) location.reload(); };
  addEventListener('pageshow', e => { if (e.persisted) check(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
}
