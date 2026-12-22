// What comes out of the desk of the player (src/audio/player.js), in dB of full scale, for some sounds that start together. In the page, without playing them: an offline context.
// `mixes`: { name: [sounds] }; a sound is a name of assets/sfx/, or { seed, db }: a blow made here, of noise, with that peak. Null for a file that the browser cannot read.
// `into`, `out`: the peaks. `held`: how many dB the limiter takes at most, and `long`: for how many ms, from the start, it takes more than 1 (a hit that comes then is lower by as much).
export const out = (page, mixes) => page.evaluate(async (mixes) => {
  const from = (p) => new URL(p, location.href.split('#')[0]).href, { desk } = await import(from('src/audio/player.js')), { dice } = await import(from('src/render/dice.js')), RATE = 48000, LOUD_DB = 4.5;
  const db = (x) => 20 * Math.log10(x), peak = (data) => data.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  const read = async (name) => { try { return await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await (await fetch(from(`assets/sfx/${name}.m4a`))).arrayBuffer()); } catch { return null; } };
  const blow = ({ seed, db: top }) => {
    const roll = dice(seed), data = new Float32Array(RATE * 0.4); let low = 0;
    for (let i = 0; i < data.length; i++) { const t = i / RATE; low += 0.3 * (2 * roll() - 1 - low); data[i] = Math.min(1, t / 0.0005) * Math.exp(-t / 0.08) * (1.5 * low + Math.sin(2 * Math.PI * (60 + 90 * Math.exp(-t / 0.03)) * t)); }
    const k = 10 ** (top / 20) / peak(data), buffer = new OfflineAudioContext(1, 1, RATE).createBuffer(1, data.length, RATE); buffer.copyToChannel(data.map((x) => x * k), 0); return buffer;
  };
  const all = {};
  for (const [name, sounds] of Object.entries(mixes)) {
    const buffers = await Promise.all(sounds.map((s) => (typeof s === 'string' ? read(s) : blow(s)))); if (buffers.includes(null)) { all[name] = null; continue; }
    const ctx = new OfflineAudioContext(1, RATE * 2.5, RATE), into = desk(ctx), sum = new Float32Array(RATE * 3);
    for (const buffer of buffers) { const node = ctx.createBufferSource(); node.buffer = buffer; node.connect(into); node.start(); buffer.getChannelData(0).forEach((x, i) => { sum[i] += x; }); }
    const data = (await ctx.startRendering()).getChannelData(0), sound = sum, STEP = 480, level = (x, at) => { let s = 0; for (let i = at; i < at + STEP; i++) s += x[i] ** 2; return db(Math.sqrt(s / STEP)); };
    const first = data.findIndex((x) => Math.abs(x) > 1e-4) - sound.findIndex((x) => Math.abs(x) > 1e-4), taken = []; // the limiter looks ahead: what comes out is late by this much
    for (let at = 0; at + STEP + first < RATE; at += STEP) if (level(sound, at) > -50) taken.push([at / 48, LOUD_DB - (level(data, at + first) - level(sound, at))]);
    all[name] = { held: +Math.max(...taken.map(([, d]) => d)).toFixed(1), long: 10 + Math.max(-10, ...taken.filter(([, d]) => d > 1).map(([ms]) => ms)), late: first, into: +db(peak(sum)).toFixed(2), out: +db(peak(data)).toFixed(2), frames: +((buffers[0].duration * RATE) / 1024).toFixed(2) };
  }
  return all;
}, mixes);
