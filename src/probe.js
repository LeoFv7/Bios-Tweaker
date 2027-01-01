export function probe(size = 2 ** 24, rounds = 4) {
  // A deterministic, single-cycle permutation gives one dependent load per step.
  const chain = new Uint32Array(size),
    copy = new Uint32Array(size)
  let seed = 17
  for (let i = 1; i < size; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const slot = Math.floor((seed / 4294967296) * i)
    chain[i] = chain[slot]
    chain[slot] = i
  }
  copy.set(chain)
  const started = performance.now()
  for (let i = 0; i < 16; i++) copy.set(chain)
  const bandwidth = (chain.byteLength * 16) / 1e6 / (performance.now() - started)
  let ix = 0
  const reads = performance.now()
  for (let i = 0; i < size; i++) ix = copy[ix]
  const latency = ((performance.now() - reads) * 1e6) / size
  if (ix !== 0) throw Error('Dependent read check failed')
  let errors = 0
  const arithmetic = performance.now()
  for (let r = 0; r < rounds; r++) {
    const mask = r % 2 ? 0x55555555 : 0xaaaaaaaa
    for (let i = 0; i < size; i++) copy[i] = i ^ mask
    for (let i = 0; i < size; i++) if (copy[i] !== (i ^ mask) >>> 0) errors++
  }
  const rate = (rounds * size) / (performance.now() - arithmetic) / 1000
  const round = (n) => Math.round(n * 100) / 100
  return {
    metrics: {
      'CPU pattern check (Mwords/s)': round(rate),
      'Copy (GB/s)': round(bandwidth),
      'Dependent read (ns)': round(latency),
      'Pattern mismatches': errors,
    },
  }
}
