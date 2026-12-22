// What comes out of the desk of the player (src/audio/player.js), in dB of full scale, for some sounds that start together. In the page, without playing them: an offline context.
// `mixes`: { name: [sounds] }; a sound is a name of assets/sfx/, or { seed, db }: a blow made here, of noise, with that peak, or { hum }: a chord that lasts, with that peak, for the music. Null for a file that the browser cannot read.
// They start half a second in: the compressor of a browser begins from a gain of nothing, and in the game it has been running for long when the first sound comes.
// `into`, `out`: the peaks. `held`: how many dB the limiter takes, every 50 ms from the start. `late`: samples it looks ahead.
export const out = (page, mixes) => page.evaluate(async (mixes) => {
  const from = (p) => new URL(p, location.href.split('#')[0]).href, { desk, LOUD, TOP } = await import(from('src/audio/player.js')), { dice } = await import(from('src/render/dice.js')), RATE = 48000;
  const db = (x) => 20 * Math.log10(x), GAIN = db(LOUD * TOP), peak = (data) => data.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  const read = async (name) => { try { return await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await (await fetch(from(`assets/sfx/${name}.m4a`))).arrayBuffer()); } catch { return null; } };
  const blow = ({ seed, db: top }) => {
    const roll = dice(seed), data = new Float32Array(RATE * 0.4); let low = 0;
    for (let i = 0; i < data.length; i++) { const t = i / RATE; low += 0.3 * (2 * roll() - 1 - low); data[i] = Math.min(1, t / 0.0005) * Math.exp(-t / 0.08) * (1.5 * low + Math.sin(2 * Math.PI * (60 + 90 * Math.exp(-t / 0.03)) * t)); }
    const k = 10 ** (top / 20) / peak(data), buffer = new OfflineAudioContext(1, 1, RATE).createBuffer(1, data.length, RATE); buffer.copyToChannel(data.map((x) => x * k), 0); return buffer;
  };
  const hum = ({ hum: top }) => {
    const data = new Float32Array(RATE * 2).map((_, i) => [110, 277.2, 659.3].reduce((x, hz) => x + Math.sin((2 * Math.PI * hz * i) / RATE), 0) * Math.min(1, i / 480)), k = 10 ** (top / 20) / peak(data);
    const buffer = new OfflineAudioContext(1, 1, RATE).createBuffer(1, data.length, RATE); buffer.copyToChannel(data.map((x) => x * k), 0); return buffer;
  };
  const all = {};
  for (const [name, sounds] of Object.entries(mixes)) {
    const buffers = await Promise.all(sounds.map((s) => (typeof s === 'string' ? read(s) : 'hum' in s ? hum(s) : blow(s)))); if (buffers.includes(null)) { all[name] = null; continue; }
    const ctx = new OfflineAudioContext(1, RATE * 3.5, RATE), into = desk(ctx), sum = new Float32Array(RATE * 3.5), LEAD = RATE / 2, STEP = 480;
    for (const buffer of buffers) { const node = ctx.createBufferSource(); node.buffer = buffer; node.connect(into); node.start(LEAD / RATE); buffer.getChannelData(0).forEach((x, i) => { sum[LEAD + i] += x; }); }
    const data = (await ctx.startRendering()).getChannelData(0), begins = (x) => x.findIndex((v) => Math.abs(v) > 1e-3), late = begins(data) - begins(sum);
    const level = (x, at) => { let s = 0; for (let i = at; i < at + STEP; i++) s += x[i] ** 2; return db(Math.sqrt(s / STEP)); }, held = [];
    for (let at = LEAD; at < LEAD + RATE && level(sum, at) > -50; at += 5 * STEP) held.push(+(GAIN - (level(data, at + late) - level(sum, at))).toFixed(1));
    all[name] = { into: +db(peak(sum)).toFixed(2), out: +db(peak(data)).toFixed(2), late, held, frames: +((buffers[0].duration * RATE) / 1024).toFixed(2) };
  }
  return all;
}, mixes);
