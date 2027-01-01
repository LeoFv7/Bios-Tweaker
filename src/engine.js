import { guideFor } from './guides.js'
import { catalog, byId, version } from './catalog.js'
import { fixture, identified, identity, isSim } from './hardware.js'

export function compatible(profile, h) {
  if (profile.family === 'X3D') return /X3D/i.test(h.cpu) && h.family === 'AMD'
  return !profile.family || profile.family === h.family
}
export function importProfile(json, h) {
  const p = JSON.parse(json)
  if (
    !p ||
    p.version !== version ||
    p.identity !== identity(h) ||
    !identified(h) ||
    typeof p.name !== 'string' ||
    !p.name.trim() ||
    p.name.length > 48 ||
    !Array.isArray(p.ids) ||
    !p.ids.length ||
    p.ids.length > catalog.length ||
    p.ids.some((id) => typeof id !== 'string' || !Object.hasOwn(byId, id)) ||
    Object.keys(p).some((k) => !['version', 'identity', 'name', 'ids'].includes(k))
  ) {
    throw Error('Use a valid profile exported for this exact desktop, firmware and catalog.')
  }
  return { version, identity: identity(h), name: p.name.trim(), ids: [...new Set(p.ids)] }
}

function conflicts(s, h) {
  if (s.family !== 'All' && h.family && s.family !== h.family) return 'Different CPU family'
  if (s.id === 'expo' && (h.socket === 'AM4' || h.memory.some((m) => m.kind === 'DDR4')))
    return 'Requires DDR5 on AM5'
  if (['bar', 'decode'].includes(s.id) && h.firmware === 'Legacy') return 'Legacy boot'
  return ''
}
export function evaluate(h, state = {}) {
  const sim = isSim(h)
  const values = Object.fromEntries(
    catalog.map((s) => [
      s.id,
      (sim ? state.simValues?.[s.id] : h.readings[s.id]?.value) ??
        (sim ? h.readings[s.id]?.value : state.observations?.[s.id]?.value) ??
        'Unknown',
    ]),
  )
  const guide = guideFor(h)
  return catalog.map((setting) => {
    const path = guide?.paths[setting.id]
    const s = path
      ? {
          ...setting,
          path: path[0],
          sources: [...new Set([guide.manual, path[1], ...setting.sources])],
          target: path[2] || setting.target,
        }
      : setting
    const current = values[s.id],
      reading = h.readings[s.id]
    const observed = state.observations?.[s.id]
    const reason = conflicts(s, h)
    const blocked = []
    if (!h.desktop) blocked.push('Desktop chassis required')
    if (!identified(h)) blocked.push('Incomplete board or firmware identity')
    if (!h.family) blocked.push('Unrecognized desktop processor')
    if (reason) blocked.push(reason)
    if (current === 'Unknown') blocked.push('Current setting unknown')
    if (!s.target) blocked.push('Reference only')
    if (s.id === 'expo' && h.socket.toUpperCase() !== 'AM5') blocked.push('AM5 socket unconfirmed')
    if (!sim && (!observed?.confirmed || !observed.reference?.trim()))
      blocked.push('Confirm documentation and prerequisites')
    if (['bar', 'decode'].includes(s.id) && h.firmware !== 'UEFI') blocked.push('UEFI boot required')
    if (['xmp', 'expo'].includes(s.id)) {
      if (!h.memory.length || h.memory.some((m) => !['DDR4', 'DDR5'].includes(m.kind)))
        blocked.push('Memory type unknown')
      const other = values[s.id === 'expo' ? 'xmp' : 'expo']
      if (!['Disabled', 'Unknown'].includes(other)) blocked.push('Conflicting memory profile')
    }
    for (const id of s.depends) {
      if (values[id] !== 'Enabled') blocked.push(byId[id].label + ' must be enabled first')
      else if (!sim && !h.readings[id] && !state.observations?.[id]?.confirmed)
        blocked.push('Confirm ' + byId[id].label + ' in setup')
    }
    if (reading?.choices.length && s.target && !reading.choices.includes(s.target))
      blocked.push('Value missing from vendor choices')
    if (
      s.target &&
      !['Disabled', s.target].includes(current) &&
      !(s.id === 'xmp' && current === 'Auto' && guide?.manual === 'z790') &&
      current !== 'Unknown'
    )
      blocked.push('Review nonstandard or automatic value in setup')
    const status = reason
      ? 'Unsupported'
      : !h.desktop
        ? 'Read-only'
        : current === 'Unknown'
          ? 'Unknown'
          : !s.target
            ? 'Read-only'
            : sim
              ? 'Simulated'
              : observed?.confirmed
                ? 'Manual'
                : 'Read-only'
    return {
      ...s,
      current,
      status,
      blocked,
      ready: !blocked.length && current !== s.target,
      matched: !reason && current === s.target,
      origin: sim ? 'Fixture' : reading ? h.provider : observed ? 'User observation' : 'Unavailable',
    }
  })
}

// A fixture transition is rebuilt from its trusted definition. There is no machine write path.
export function simulate(h, state, id, confirmation) {
  if (
    !isSim(h) ||
    !Object.hasOwn(h.readings, id) ||
    identity(h) !== identity(fixture(h.source)) ||
    confirmation !== true ||
    state.pending
  )
    throw Error('Simulation unavailable')
  const row = evaluate(fixture(h.source), state).find((s) => s.id === id)
  if (!row?.ready) throw Error('Check prerequisites before simulating')
  return {
    ...state,
    simValues: { ...state.simValues, [id]: row.target },
    pending: { id, before: row.current, target: row.target, boot: h.boot },
    undo: [...(state.undo || []), { id, before: row.current }],
  }
}
export function rollback(h, state, confirmed) {
  if (!isSim(h) || !confirmed || !state.undo?.length) throw Error('No simulated transaction to restore')
  const { id, before } = state.undo.at(-1)
  return {
    ...state,
    simValues: { ...state.simValues, [id]: before },
    undo: state.undo.slice(0, -1),
    pending: null,
  }
}
export function verify(h, state) {
  const p = state.pending
  if (!p) throw Error('No pending change')
  if (isSim(h))
    return evaluate(h, state).find((r) => r.id === p.id)?.current === p.target
      ? 'Simulated match'
      : 'Simulated mismatch'
  if (!h.boot || !p.boot || h.boot === p.boot) return 'Waiting for a new Windows boot'
  const live = h.readings[p.id]
  if (!live) return 'No vendor readback. Check setup manually.'
  return live.value === p.target ? 'Vendor readback matches' : 'Vendor readback differs'
}
export function snapshot(h, state) {
  return {
    identity: identity(h),
    version,
    time: new Date().toISOString(),
    source: h.source,
    inventory: h,
    values: evaluate(h, state)
      .filter((r) => r.current !== 'Unknown')
      .map(({ id, current, origin }) => ({ id, current, origin })),
  }
}
export function diff(before, after) {
  if (before.identity !== after.identity || before.version !== after.version)
    throw Error('Incompatible snapshot')
  const map = (rows) => new Map(rows.map((r) => [r.id, r.current]))
  const a = map(before.values),
    b = map(after.values)
  return catalog
    .filter((s) => a.get(s.id) !== b.get(s.id))
    .map((s) => ({
      name: s.label,
      before: a.get(s.id) ?? 'Unknown',
      after: b.get(s.id) ?? 'Unknown',
    }))
}
