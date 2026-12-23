// slow-serve.mjs <root> <port>: tools/perf/serve.mjs on every address of this machine, the page with its modules named as the published one, and the film as long as it is live.
// Prints the hash of its key: the browser is told to trust that one, so that its cache keeps files as from a real server.
import { serve } from './serve.mjs';
const s = await serve(process.argv[2], { film: 1410460, host: '0.0.0.0', port: Number(process.argv[3]) }); s.name(true); console.log(s.spki);
