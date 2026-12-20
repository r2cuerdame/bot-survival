export class Rng {
  constructor(seed) {
    this.state = seed >>> 0;
    if (this.state === 0) this.state = 0x9e3779b9;
  }

  nextU32() {
    let x = this.state;
    x = (x ^ (x << 13)) >>> 0;
    x = (x ^ (x >>> 17)) >>> 0;
    x = (x ^ (x << 5)) >>> 0;
    this.state = x;
    return x;
  }

  nextFloat() {
    return this.nextU32() / 4294967296.0;
  }

  range(a, b) {
    return a + (b - a) * this.nextFloat();
  }

  int(n) {
    return Math.floor(this.nextFloat() * n);
  }

  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = this.int(i + 1);
      const t = arr[i];
      arr[i] = arr[j];
      arr[j] = t;
    }
    return arr;
  }
}

export function fnv1a32(bytes) {
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    h = (h ^ (bytes[i] & 0xff)) >>> 0;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function fnv1aString(s) {
  const bytes = [];
  for (let i = 0; i < s.length; i++) {
    let c = s.charCodeAt(i);
    if (c < 0x80) bytes.push(c);
    else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return fnv1a32(bytes);
}

export function mixSeed(seed, salt) {
  return fnv1aString(`knot-kite:${seed >>> 0}:${salt}`);
}

export function dailySeed(year, month, day) {
  const ymd = `${year}`.padStart(4, '0') + `${month}`.padStart(2, '0') + `${day}`.padStart(2, '0');
  return fnv1aString(`knot-kite-daily:${ymd}`);
}

export function kstDate(nowMs = Date.now()) {
  const d = new Date(nowMs + 9 * 3600 * 1000);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

const TWO_PI = 6.283185307179586;

function reduce(x) {
  let r = x - TWO_PI * Math.floor(x / TWO_PI);
  if (r > Math.PI) r -= TWO_PI;
  return r;
}

export function dsin(x) {
  const r = reduce(x);
  const r2 = r * r;
  let term = r;
  let sum = r;
  for (let k = 1; k < 14; k++) {
    term = -term * r2 / ((2 * k) * (2 * k + 1));
    sum += term;
  }
  return sum;
}

export function dcos(x) {
  const r = reduce(x);
  const r2 = r * r;
  let term = 1;
  let sum = 1;
  for (let k = 1; k < 14; k++) {
    term = -term * r2 / ((2 * k - 1) * (2 * k));
    sum += term;
  }
  return sum;
}
