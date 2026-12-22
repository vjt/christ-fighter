// How fast the line is, in bytes a second: what this page has had from the network, in the time in which it was waiting for something. `entries`: what the browser
// has written down of each file (performance.getEntriesByType('resource')); one that it had kept has no bytes. The waits for the answers are in it too, so a line is never thought faster than it is. 0: not known.
export function rateOf(entries) {
  const came = entries.filter((e) => e.transferSize > 0).sort((a, b) => a.requestStart - b.requestStart);
  let bytes = 0, busy = 0, until = 0; // milliseconds
  for (const { requestStart, responseEnd, transferSize } of came) { bytes += transferSize; busy += Math.max(0, responseEnd - Math.max(until, requestStart)); until = Math.max(until, responseEnd); }
  return busy > 0 ? (1000 * bytes) / busy : 0;
}
