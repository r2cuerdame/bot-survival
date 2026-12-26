import { SLOT } from '../core.js';

const bass = [[SLOT / 2, 0.22], [SLOT, 0.14], [SLOT * 1.5, 0.07]];
const room = [[0.063, 0.12], [0.117, 0.09], [0.191, 0.06], [0.283, 0.04]];

function withTail(context, source, dry, cutoff, taps) {
  const rate = source.sampleRate;
  const echoes = taps.map(([time, gain]) => [Math.round(time * rate), gain]);
  const buffer = context.createBuffer(source.numberOfChannels, source.length + echoes.at(-1)[0], rate);
  const decay = 1 - Math.exp(-2 * Math.PI * cutoff / rate);
  for (let channel = 0; channel < source.numberOfChannels; channel++) {
    const input = source.getChannelData(channel);
    const output = buffer.getChannelData(channel);
    let filtered = 0;
    for (let i = 0; i < input.length; i++) {
      filtered += decay * (input[i] - filtered);
      output[i] += input[i] * dry;
      const end = Math.min(1, (input.length - 1 - i) / (rate * 0.012));
      for (const [delay, gain] of echoes) output[i + delay] += filtered * end * gain;
    }
  }
  return buffer;
}

export function cutMix(context, bank, active) {
  const mix = new Map();
  for (const [name, sample] of Object.entries(bank)) {
    if (/^bass\d+$/.test(name)) mix.set(name, withTail(context, sample, 0.86, 360, bass));
    else if (/^(hat|open|clap|snare|sing\d+|stab\d+|bell\d+|lead\d+)$/.test(name)) {
      mix.set(name, withTail(context, sample, 0.94, 2800, room));
    }
  }
  return new Proxy(bank, {
    get(target, name) {
      return active() && mix.has(name) ? mix.get(name) : target[name];
    },
  });
}
