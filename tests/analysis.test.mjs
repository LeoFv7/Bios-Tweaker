import test from 'node:test'
import assert from 'node:assert/strict'
import { parseIFR, example } from '../src/ifr.js'
import { parseCapture } from '../src/bench.js'
import { probe } from '../src/probe.js'
test('raw and packaged IFR expose stores, guard dependencies and ranges', () => {
  for (const bytes of [example, Uint8Array.of(example.length + 4, 0, 0, 2, ...example)]) {
    const result = parseIFR(bytes)
    assert.equal(result.stores[0].name, 'Setup')
    assert.equal(result.questions[0].range, '0 … 8 / step 1')
    assert.equal(result.questions[1].conditions[0].terms[0], 'Q1 = 0')
    assert.ok(result.questions[1].readOnly)
  }
})
test('IFR one-of options, EFI storage and mixed endian GUIDs', () => {
  const r = parseIFR(
    Uint8Array.of(
      38,
      28,
      1,
      0,
      1,
      2,
      3,
      4,
      ...Array(12).fill(0),
      7,
      0,
      0,
      0,
      8,
      0,
      65,
      0,
      5,
      145,
      1,
      0,
      2,
      0,
      3,
      0,
      1,
      0,
      0,
      0,
      0,
      16,
      0,
      2,
      1,
      9,
      7,
      4,
      0,
      0,
      0,
      2,
      41,
      2,
    ),
  )
  assert.equal(r.questions[0].options[0].value, '2')
  assert.equal(r.stores[0].name, 'A')
  assert.match(r.stores[0].guid, /^04030201-/)
})
test('reject malformed lengths, incomplete scopes, oversized and unrelated images', () => {
  for (const b of [
    example.slice(0, -2),
    example.slice(0, -1),
    [41, 2, 41, 2],
    [7, 0, 0, 0],
    [7, 14, ...Array(12).fill(0)],
    new Uint8Array(4194305),
  ]) {
    assert.throws(() => parseIFR(new Uint8Array(b)))
  }
})
test('PresentMon lows use the slowest intervals, with sample limits', () => {
  const csv =
    'Application,ProcessID,SwapChainAddress,MsBetweenPresents\n' +
    'game,1,0,10\n'.repeat(999) +
    'game,1,0,110'
  const { metrics, frames } = parseCapture(csv)
  assert.equal(frames, 1000)
  assert.equal(metrics['Average FPS'], 99.01)
  assert.equal(metrics['1% low FPS'], 50)
  assert.equal(metrics['0.1% low FPS'], 9.091)
  assert.throws(() => parseCapture(csv + '\ngame,1,1,5'))
  assert.throws(() => parseCapture(csv + '\ngame,1,0,-1'))
  assert.throws(() => parseCapture('FrameTime\n0.1'))
  assert.equal(parseCapture('FrameTime\n' + '20\n'.repeat(100)).metrics['0.1% low FPS'], undefined)
})
test('telemetry duration, latency, power and temperature are distinct', () => {
  const r = parseCapture(
    'DpcDurationUs,DpcLatencyUs,CpuTemperatureC,GpuPowerW\n123,90,61,240\n90,120,65,200',
  )
  assert.deepEqual(Object.values(r.metrics), [123, 65, 240, 120])
  assert.throws(() => parseCapture('DpcDurationUs\nbad'))
})
test('dependent reads, memory copy and pattern verification execute', () => {
  const { metrics } = probe(2 ** 20, 2)
  assert.equal(metrics['Pattern mismatches'], 0)
  assert.ok(metrics['Copy (GB/s)'] > 0)
  assert.ok(metrics['Dependent read (ns)'] > 0)
})

import { parseStrings } from '../src/strings.js'
test('matching language package resolves prompt IDs and skips missing string IDs', () => {
  const bytes = Uint8Array.of(
    0,
    0,
    0,
    4,
    49,
    0,
    0,
    0,
    49,
    0,
    0,
    0,
    ...Array(34).fill(0),
    101,
    110,
    0,
    0x22,
    10,
    0x14,
    65,
    0,
    0,
    0,
    0x20,
    11,
    0,
    0,
  )
  bytes[0] = bytes.length
  const { language, strings } = parseStrings(bytes)
  assert.equal(language, 'en')
  assert.equal(strings[11], 'A')
  assert.equal(strings[12], 'A')
  bytes[51] = 0x10
  assert.throws(() => parseStrings(bytes))
  assert.throws(() => parseStrings(bytes.slice(0, -1)))
})
