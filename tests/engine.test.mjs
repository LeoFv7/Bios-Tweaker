import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog, presets, byId } from '../src/catalog.js'
import { sources } from '../src/sources.js'
import { fixture, identity, normalize, identified } from '../src/hardware.js'
import { guideFor } from '../src/guides.js'
import {
  simulate,
  rollback,
  verify,
  diff,
  snapshot,
  compatible,
  evaluate,
  importProfile,
} from '../src/engine.js'
import { sample } from './windows.mjs'
const h = normalize(sample)
const am5 = fixture('am5')
const row = (hw, id, state) => evaluate(hw, state).find((r) => r.id === id)
const observations = { turbo: { value: 'Disabled', confirmed: true, reference: 'Test manual' } }
test('all catalog references, dependencies and profiles resolve', () => {
  assert.equal(Object.keys(byId).length, catalog.length)
  for (const r of catalog) {
    assert.ok(r.sources.length && r.sources.every((k) => sources[k]?.startsWith('https://')), r.label)
    assert.ok(r.depends.every((id) => byId[id]))
  }
  for (const p of presets) assert.ok(p.ids.every((id) => byId[id]))
  assert.equal(compatible(presets[4], h), false)
  assert.equal(compatible(presets[4], am5), true)
})
test('Windows normalization retains DDR5 topology, board, GPU and stepping', () => {
  assert.equal(h.memory[0].gb, 16)
  assert.equal(h.memory[0].kind, 'DDR5')
  assert.equal(h.gpus[0].name, 'Intel Arc A770')
  assert.equal(h.chipset, 'Z690')
  assert.equal(h.stepping, '2')
  assert.equal(identified(h), true)
  assert.equal(guideFor({ ...h, board: h.board + ' DDR4' }), undefined)
  assert.equal(row(h, 'xmp').target, 'Profile1')
  assert.equal(row({ ...am5, brand: 'ASRock', board: 'B650M Pro RS' }, 'boost').target, 'Auto')
})
test('portable, mixed, virtual, ambiguous and incomplete inventories fail closed', () => {
  for (const extra of [
    { enclosure: [9] },
    { enclosure: [3, 10] },
    { enclosure: [] },
    { model: 'Virtual Machine' },
    { type: 2 },
    { board: { ...sample.board, Version: 'To Be Filled By O.E.M.' } },
  ]) {
    const machine = normalize({ ...sample, ...extra })
    assert.equal(identified(machine), false)
    assert.equal(row(machine, 'turbo', { observations }).ready, false)
  }
  const duplicate = normalize({ ...sample, attributes: sample.attributes.concat(sample.attributes) })
  assert.equal(row(duplicate, 'turbo').current, 'Unknown')
})
test('observations unlock manual plans only and cannot override provider readings', () => {
  assert.equal(row(h, 'turbo').ready, false)
  assert.equal(row(h, 'turbo', { observations }).ready, true)
  assert.equal(row(h, 'turbo', { observations: { turbo: { value: 'Enabled' } } }).current, 'Disabled')
  assert.equal(row(h, 'boost').status, 'Unsupported')
  assert.equal(row(h, 'expo').status, 'Unsupported')
  assert.throws(() => simulate(h, {}, 'turbo', true))
  assert.throws(() => rollback(h, { undo: [{}] }, true))
  const bad = normalize({ ...sample, attributes: [{ ...sample.attributes[0], choices: ['Auto'] }] })
  assert.equal(row(bad, 'turbo', { observations }).ready, false)
})
test('dependencies, nonstandard values, legacy boot and unverified settings block plans', () => {
  assert.equal(row(am5, 'bar').ready, true)
  assert.equal(row({ ...am5, firmware: 'Legacy' }, 'bar').ready, false)
  assert.equal(row(am5, 'bar', { simValues: { decode: 'Disabled' } }).ready, false)
  assert.equal(row(am5, 'pbo').ready, false)
  assert.equal(row(am5, 'expo', { simValues: { xmp: 'Profile 1' } }).ready, false)
  assert.equal(row(am5, 'expo').target, 'EXPO I')
  assert.equal(row(am5, 'cppc', { simValues: { cppc: 'Auto' } }).ready, false)
})
test('simulated transaction requires confirmation and preserves a reversible baseline', () => {
  assert.throws(() => simulate(am5, {}, 'preferred', true))
  assert.throws(() => simulate(am5, {}, 'cppc', false))
  const base = snapshot(am5, {})
  const state = simulate(am5, {}, 'cppc', true)
  assert.throws(() => simulate(am5, state, 'bar', true))
  assert.equal(verify(am5, state), 'Simulated match')
  assert.equal(row(am5, 'preferred', state).ready, true)
  assert.deepEqual(diff(base, snapshot(am5, state)), [
    { name: 'CPPC', before: 'Disabled', after: 'Enabled' },
  ])
  assert.throws(() => rollback(am5, state, false))
  assert.deepEqual(diff(base, snapshot(am5, rollback(am5, state, true))), [])
  assert.throws(() => diff(base, snapshot(h, {})))
})
test('live verification requires a changed boot and an independent vendor reading', () => {
  const state = { pending: { boot: h.boot, id: 'turbo', target: 'Enabled' } }
  assert.match(verify(h, state), /Waiting/)
  const reboot = { ...h, boot: 'next' }
  assert.match(verify(reboot, state), /differs/)
  assert.match(verify({ ...reboot, readings: {} }, state), /No vendor/)
  assert.match(verify({ ...reboot, readings: { turbo: { value: 'Enabled' } } }, state), /matches/)
})
test('portable profiles contain only recognized IDs and bind to an exact inventory', () => {
  const p = { version: 1, name: 'Game', identity: identity(am5), ids: ['cppc', 'bar'] }
  assert.deepEqual(importProfile(JSON.stringify(p), am5), p)
  for (const hw of [
    h,
    fixture('am4'),
    { ...am5, revision: '2' },
    { ...am5, bios: 'new' },
    { ...am5, source: 'windows' },
    { ...am5, memory: [] },
  ]) {
    assert.throws(() => importProfile(JSON.stringify(p), hw))
  }
  for (const extra of [{ version: 2 }, { ids: ['__proto__'] }, { values: { bar: 42 } }, { ids: [] }]) {
    assert.throws(() => importProfile(JSON.stringify({ ...p, ...extra }), am5))
  }
})
