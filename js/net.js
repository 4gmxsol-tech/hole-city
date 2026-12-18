/* ==========================================================================
   net.js - one fetch helper for the data files.
   A phone on a bad connection drops a request now and then; a single miss used
   to leave the game stuck on the loading screen forever.
   ========================================================================== */

export async function fetchJson(url, opts = {}, tries = 3) {
  let lastErr = null;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, opts);
      if (!res.ok) throw new Error(url + ' ' + res.status);
      return await res.json();
    } catch (err) {
      lastErr = err;
      if (i < tries - 1) await new Promise((r) => setTimeout(r, 400 * (i + 1)));
    }
  }
  throw lastErr || new Error('could not load ' + url);
}
