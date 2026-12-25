const HEAD = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'.split('')
const MID = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'.split('')
const TAIL = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ']
const TURN = { ㄱ: 'ㄴ', ㄴ: 'ㄱ', ㄹ: 'ㄹ', ㅁ: 'ㅁ', ㅇ: 'ㅇ' }
const TURN_MID = { ㅗ: 'ㅜ', ㅜ: 'ㅗ' }

export const BLOCK = new Set('곰물불벽강논'.split(''))
export const OPEN = new Set('문북별감공국굴'.split(''))
export const known = c => BLOCK.has(c) || OPEN.has(c)

export function split(c) {
  const n = c.charCodeAt(0) - 44032
  return [HEAD[Math.floor(n / 588)], MID[Math.floor((n % 588) / 28)], TAIL[n % 28]]
}
export const join = (a, b, c) => String.fromCharCode(44032 + HEAD.indexOf(a) * 588 + MID.indexOf(b) * 28 + TAIL.indexOf(c))

export function flip(c) {
  const [a, b, f] = split(c)
  if (!TURN[a] || !TURN_MID[b] || !TURN[f]) return null
  const r = join(TURN[f], TURN_MID[b], TURN[a])
  return known(r) ? r : null
}

export function swap(p, q) {
  const a = split(p), b = split(q)
  if (a[2] === b[2]) return null
  const r = [join(a[0], a[1], b[2]), join(b[0], b[1], a[2])]
  return known(r[0]) && known(r[1]) ? r : null
}

export function advance(words, at) {
  while (at < words.length && OPEN.has(words[at])) at++
  return at
}

export function moves(words) {
  const out = []
  for (let i = 0; i < words.length; i++) {
    const f = flip(words[i])
    if (f) out.push({ kind: 'flip', i, words: words.map((w, k) => (k === i ? f : w)) })
    for (let j = i + 1; j < words.length; j++) {
      const s = swap(words[i], words[j])
      if (s) out.push({ kind: 'swap', i, j, words: words.map((w, k) => (k === i ? s[0] : k === j ? s[1] : w)) })
    }
  }
  return out
}

export function solve(words, at = 0) {
  const start = advance(words, at)
  if (start >= words.length) return []
  const seen = new Set([words.join('') + start])
  let queue = [{ words, at: start, path: [] }]
  while (queue.length) {
    const next = []
    for (const s of queue) {
      for (const m of moves(s.words)) {
        const k = advance(m.words, s.at)
        const path = [...s.path, m]
        if (k >= words.length) return path
        const key = m.words.join('') + k
        if (seen.has(key)) continue
        seen.add(key)
        next.push({ words: m.words, at: k, path })
      }
    }
    queue = next
  }
  return null
}

export const STAGES = ['곰', '불벽', '곰강', '논불', '물곰', '강물곰'].map(s => s.split(''))
