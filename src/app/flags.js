// Runtime flags come from location.hash, never from the query string.
export function parseFlags(hash) {
  const out = {};
  for (const part of String(hash).replace(/^#/, '').split(',')) {
    if (!part) continue;
    const i = part.indexOf('=');
    if (i < 0) out[part] = true;
    else out[part.slice(0, i)] = part.slice(i + 1);
  }
  return out;
}
