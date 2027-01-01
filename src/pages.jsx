import React, { useState, useEffect, useRef } from 'react'
import {
  ArrowRight,
  Check,
  Download,
  Plus,
  Play,
  Save,
  RotateCcw,
  Trash2,
  FileSearch,
  ChartNoAxesCombined,
} from 'lucide-react'
import { Button, Panel, Modal, Field, Select, Badge, KeyValues, date, save, Upload } from './ui'
import { catalog, byId, presets, version } from './catalog'
import { compatible, importProfile, snapshot, diff, rollback, verify } from './engine'
import { identity, identified, isSim } from './hardware'
import { guideFor } from './guides'
import { sources } from './sources'
import { parseStrings } from './strings'
import { parseIFR, example } from './ifr'

export function Hardware({ hw: h, scan }) {
  return (
    <>
      <div className="pair">
        <Panel title="System identity" extra={<Button onClick={() => scan(h.source)}>Rescan</Button>}>
          <KeyValues
            pairs={[
              ['Machine', h.model || h.board],
              ['Chassis', h.desktop ? 'Desktop' : 'Unconfirmed or portable'],
              ['Manufacturer', h.brand],
              ['Motherboard', h.board],
              ['Revision', h.revision],
              ['Chipset', h.chipset],
            ]}
          />
        </Panel>
        <Panel title="Processor">
          <KeyValues
            pairs={[
              ['Model', h.cpu],
              ['Family', h.family],
              ['Socket', h.socket],
              ['Stepping', h.stepping],
              ['Cores', h.cores],
              ['Threads', h.threads],
            ]}
          />
        </Panel>
        <Panel title="Physical memory">
          <KeyValues
            pairs={h.memory.map((m, i) => [
              m.slot || 'DIMM ' + (i + 1),
              [m.gb + ' GB', m.kind, m.speed && m.speed + ' MT/s', m.manufacturer, m.part]
                .filter(Boolean)
                .join(' · '),
            ])}
          />
          <p>
            SMBIOS reports configured speed. A data rate alone cannot identify the active memory profile.
          </p>
        </Panel>
        <Panel title="Graphics adapters">
          <KeyValues
            pairs={h.gpus.map((g, i) => [
              'GPU ' + (i + 1),
              g.name + ' · ' + (g.driver || 'Driver unknown'),
            ])}
          />
        </Panel>
      </div>
      <Panel title="Chipset identification">
        <p>
          Chipset names come from the reported PCI bridge descriptions when available. Confirm the model
          in your board documentation.
        </p>
        {h.bridges.map((b, i) => (
          <code key={i}>{b}</code>
        ))}
      </Panel>
    </>
  )
}
export function Firmware({ hw: h, rows, go }) {
  return (
    <div className="pair">
      <Panel title="Firmware identity">
        <KeyValues
          pairs={[
            ['Manufacturer', h.implementation],
            ['BIOS release', h.bios],
            ['Boot mode', h.firmware],
            ['Inventory provider', h.provider],
            ['Automatic writes', 'Unavailable'],
            ['Last boot', isSim(h) ? 'Simulation' : h.boot && date(h.boot)],
          ]}
        />
        <Button onClick={() => go('Hidden Settings')}>
          Inspect exported forms <ArrowRight />
        </Button>
      </Panel>
      <Panel title="Reported settings">
        <KeyValues
          pairs={rows
            .filter((s) => s.current !== 'Unknown')
            .map((s) => [s.label, s.current + ' · ' + s.origin])}
        />
        {!Object.keys(h.readings).length && (
          <p>
            No recognized vendor settings were reported. Confirm the menu path and value in setup to
            record an observation for this boot.
          </p>
        )}
        <Button onClick={() => go('Compatibility Database')}>Browse settings</Button>
      </Panel>
    </div>
  )
}

export function Profiles({ hw, change, profiles, data, active, rows, open, notify }) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState('')
  const [ids, setIds] = useState(active.ids)
  const [group, setGroup] = useState('CPU')
  function install(profile) {
    if (profiles.some((p) => p.name.toLowerCase() === profile.name.toLowerCase()))
      return notify('That profile name is already in use.')
    change(
      { profiles: [...(data.profiles || []), profile], active: profile.name },
      'Profile saved',
      profile.name,
    )
    setEditing(false)
    notify('Profile saved')
  }
  const profile = { name: active.name, ids: active.ids, identity: identity(hw), version }
  const unlocked = identified(hw)
  return (
    <>
      <div className="inline">
        <Button
          primary
          icon={Plus}
          disabled={!unlocked}
          onClick={() => {
            setName('')
            setIds(active.ids)
            setEditing(true)
          }}
        >
          Customize profile
        </Button>
        <Upload
          onError={notify}
          accept=".json"
          disabled={!unlocked}
          onFile={async (f) => {
            const p = importProfile(await f.text(), hw)
            if (
              profiles.some((t) => t.name === p.name && JSON.stringify(t.ids) === JSON.stringify(p.ids))
            ) {
              change({ active: p.name }, 'Profile selected', p.name)
              notify('Matching profile selected')
            } else install(p)
          }}
        >
          Import
        </Upload>
        <Button icon={Download} disabled={!unlocked} onClick={() => save('profile', profile)}>
          Export selected
        </Button>
      </div>
      <p>
        Profiles prioritize review items. Selection never changes hardware.{' '}
        {unlocked ? '' : 'Custom profiles require a complete desktop and BIOS identity.'}
      </p>
      <div className="pair">
        {profiles.map((p) => (
          <button
            key={p.name}
            disabled={!compatible(p, hw)}
            className={'choice ' + (p === active ? 'chosen' : '')}
            onClick={() => change({ active: p.name }, 'Profile selected', p.name)}
          >
            <div className="panelhead">
              <h3>{p.name}</h3>
              {p === active ? <Check className="accent" /> : <span>{p.ids.length} items</span>}
            </div>
            <span>{compatible(p, hw) ? p.description || 'Custom profile' : p.family + ' required'}</span>
          </button>
        ))}
      </div>
      <Panel
        title={active.name}
        extra={
          !presets.includes(active) && (
            <Button
              icon={Trash2}
              onClick={() =>
                change(
                  { active: '', profiles: data.profiles.filter((p) => p !== active) },
                  'Profile removed',
                  active.name,
                )
              }
            >
              Remove
            </Button>
          )
        }
      >
        {active.ids
          .map((id) => rows.find((s) => s.id === id))
          .map((s) => (
            <button className="line" key={s.id} onClick={() => open(s.id)}>
              {s.label}
              <span>
                {s.status} · {s.current}
              </span>
            </button>
          ))}
      </Panel>
      {editing && (
        <Modal title="Customize profile" close={() => setEditing(false)}>
          <Field label="Profile name">
            <input value={name} maxLength={48} onChange={(e) => setName(e.target.value)} />
          </Field>
          <div className="inline">
            <Select
              label="Category"
              value={group}
              options={['CPU', 'Memory', 'GPU', 'Platform']}
              onChange={setGroup}
            />
            <Button onClick={() => setIds([])}>Clear all</Button>
            <span>{ids.length} selected</span>
          </div>
          {catalog
            .filter((s) => s.group === group)
            .map((s) => (
              <label className="tick" key={s.id}>
                <input
                  type="checkbox"
                  checked={ids.includes(s.id)}
                  onChange={(e) =>
                    setIds(e.target.checked ? [...ids, s.id] : ids.filter((id) => id !== s.id))
                  }
                />
                {s.label}
              </label>
            ))}
          <Button
            primary
            disabled={!ids.length || !name.trim()}
            onClick={() => install(importProfile(JSON.stringify({ ...profile, name, ids }), hw))}
          >
            Save profile
          </Button>
        </Modal>
      )}
    </>
  )
}
const vendors = {
  ASUS: 'www.asus.com/support',
  MSI: 'www.msi.com/support',
  Gigabyte: 'www.gigabyte.com/Support',
  ASRock: 'www.asrock.com/support',
  HP: 'support.hp.com',
  Dell: 'www.dell.com/support',
  Lenovo: 'support.lenovo.com',
}
export function Recovery({ hw: h, data, change, scan, notify }) {
  const [confirm, setConfirm] = useState(false)
  const [observed, setObserved] = useState('')
  const p = data.pending
  const guide = guideFor(h)
  const current = snapshot(h, data)
  const sim = isSim(h)
  const backups = data.backups || []
  function finish() {
    const result = verify(h, data)
    const manual = result.startsWith('No vendor')
    if (manual && !observed.trim()) return
    const patch = { pending: null }
    let outcome = result
    if (manual) {
      patch.observations = {
        ...data.observations,
        [p.id]: { value: observed.trim(), confirmed: false, reference: p.reference },
      }
      outcome = observed.trim() === p.target ? 'User reports a match' : 'User reports a difference'
    }
    change(
      patch,
      outcome,
      byId[p.id].label +
        ' · expected ' +
        p.target +
        ' · observed ' +
        (manual ? observed.trim() : current.values.find((v) => v.id === p.id)?.current),
    )
    notify(outcome)
  }
  return (
    <>
      {p && (
        <Panel
          title={sim ? 'Simulated transaction' : 'Manual checklist'}
          extra={
            <Button
              onClick={() =>
                save('plan', {
                  ...current,
                  pending: p,
                  setting: { ...byId[p.id], target: p.target },
                  recovery: data.recovery,
                  modelGuide: guide,
                  manual: p.reference,
                })
              }
            >
              Export plan
            </Button>
          }
        >
          <h3>
            {byId[p.id].label} · {p.before} → {p.target}
          </h3>
          <p>{byId[p.id].requirement}</p>
          {!sim && (
            <>
              <p>{p.reference}</p>
              <p>
                Record the original value. Use the documented setup menu, change only this setting, save
                and restart. Restore the original through the same menu if unstable.
              </p>
              <p>{verify(h, data)}</p>
              {verify(h, data).startsWith('No vendor') && (
                <Field label="Value observed manually in BIOS after reboot">
                  <input value={observed} maxLength={64} onChange={(e) => setObserved(e.target.value)} />
                </Field>
              )}
            </>
          )}
          <div className="inline">
            <Button
              primary
              disabled={
                !sim &&
                (verify(h, data).startsWith('Waiting') ||
                  (verify(h, data).startsWith('No vendor') && !observed.trim()))
              }
              onClick={finish}
            >
              {sim ? 'Simulate reboot & verify' : 'Record verification'}
            </Button>
            {!sim && (
              <>
                <Button onClick={() => scan(h.source)}>Rescan Windows</Button>
                <Button
                  onClick={() => change({ pending: null }, 'Plan closed without verification', p.id)}
                >
                  Close plan
                </Button>
              </>
            )}
          </div>
        </Panel>
      )}
      <div className="pair">
        <Panel title="Configuration snapshots">
          <p>
            Capture inventory and known values for this desktop. A snapshot cannot restore firmware or
            recover a failed POST.
          </p>
          <div className="inline">
            <Button
              primary
              icon={Save}
              onClick={() => {
                change({ backups: [current, ...backups].slice(0, 15) }, 'Snapshot saved', h.board)
                notify('Snapshot saved')
              }}
            >
              Save snapshot
            </Button>
            <Button icon={Download} onClick={() => save('snapshot', current)}>
              Export current
            </Button>
          </div>
          {sim && !!data.undo?.length && (
            <div className="box">
              <label>
                <input
                  type="checkbox"
                  checked={confirm}
                  onChange={(e) => setConfirm(e.target.checked)}
                />
                Restore the last simulated setting
              </label>
              <Button
                icon={RotateCcw}
                disabled={!confirm}
                onClick={() => {
                  change(rollback(h, data, confirm), 'Simulation rolled back', data.undo.at(-1).id)
                  setConfirm(false)
                }}
              >
                Roll back simulation
              </Button>
            </div>
          )}
        </Panel>
        <Panel title="Physical recovery">
          <h3>
            {h.brand} {h.board} · Rev {h.revision || 'unknown'}
          </h3>
          {guide && (
            <>
              <p>{guide.recovery}</p>
              <code>{sources[guide.manual]}</code>
            </>
          )}
          <p>
            Locate this exact revision’s manual and its recovery section at{' '}
            {vendors[h.brand] || 'the board manufacturer’s support site'}. Keep your disk encryption
            recovery key available.
          </p>
          <p>
            If POST fails, software cannot run. Follow the board’s power isolation and Clear CMOS
            procedure. Use BIOS Flashback only on a documented model with the exact official image and
            designated port.
          </p>
          <Field label="Verified manual reference and recovery steps">
            <textarea
              key={identity(h)}
              maxLength={1200}
              defaultValue={data.recovery || ''}
              onBlur={(e) => {
                if (e.target.value !== data.recovery)
                  change({ recovery: e.target.value }, 'Recovery notes updated', h.board)
              }}
            />
          </Field>
        </Panel>
      </div>
      <Panel title="Compare with current configuration" extra={<span>{backups.length} / 15</span>}>
        {!backups.length && <p>Save a snapshot to compare values after a change.</p>}
        {backups.map((b) => {
          const changes = diff(b, current)
          return (
            <details key={b.time}>
              <summary>
                {date(b.time)} · {changes.length} differences
              </summary>
              <KeyValues pairs={changes.map((c) => [c.name, c.before + ' → ' + c.after])} />
              <Button onClick={() => save('snapshot', b)}>Export snapshot</Button>
            </details>
          )
        })}
      </Panel>
    </>
  )
}
export function HistoryView({ data }) {
  const history = data.history || []
  return (
    <Panel
      title="Transaction journal"
      extra={
        <Button icon={Download} onClick={() => save('history', history)}>
          Export log
        </Button>
      }
    >
      {!history.length && <p>No actions recorded for this system.</p>}
      {history.map((e, i) => (
        <div className="line" key={i}>
          <div>
            <b>{e.action}</b>
            <p>{e.detail}</p>
          </div>
          <span>
            {e.source} · {date(e.time)}
          </span>
        </div>
      ))}
    </Panel>
  )
}

const describe = (conditions) =>
  conditions
    .map(
      (c) =>
        c.label + ' · ' + (c.terms.slice(0, 10).join(', ').slice(0, 160) || 'expression unresolved'),
    )
    .join(' / ')
export function Explorer({ notify }) {
  const [doc, setDoc] = useState(null)
  const [language, setLanguage] = useState(null)
  const label = (id) => language?.strings[id]?.slice(0, 180)
  const [tab, setTab] = useState('questions')
  const [query, setQuery] = useState('')
  const [conditional, setConditional] = useState(false)
  const [limit, setLimit] = useState(60)
  function load(bytes, name) {
    setDoc(null)
    setLanguage(null)
    const content = parseIFR(bytes)
    setDoc({ ...content, name })
    setTab(content.questions.length ? 'questions' : content.forms.length ? 'forms' : 'stores')
    setQuery('')
    setConditional(false)
    setLimit(60)
  }
  const list =
    doc?.[tab].filter(
      (row) =>
        (!conditional || tab === 'stores' || row.conditions.length) &&
        [
          label(row.prompt ?? row.title),
          row.id,
          row.formset,
          row.kind,
          row.name,
          row.guid,
          row.form,
          row.prompt,
        ]
          .join(' ')
          .toLowerCase()
          .includes(query.toLowerCase()),
    ) || []
  return (
    <>
      <Panel title="Read-only IFR analysis">
        <p>
          Open a single extracted UEFI HII forms package or raw IFR stream. String numbers reference the
          original string package. Condition terms are partial references. Actual visibility and live
          values remain unknown.
        </p>
        <div className="inline">
          <Upload
            onError={notify}
            accept=".bin,.ifr,.hii"
            max={4194304}
            onFile={async (f) => load(new Uint8Array(await f.arrayBuffer()), f.name)}
          >
            Open forms package
          </Upload>
          <Button icon={FileSearch} onClick={() => load(example, 'Synthetic IFR example')}>
            Load example
          </Button>
        </div>
      </Panel>
      {doc && (
        <Panel title={doc.name} extra={<span>{doc.unknown} unparsed opcodes</span>}>
          <div className="inline">
            <Upload
              onError={notify}
              accept=".bin,.hii,.strings"
              max={4194304}
              onFile={async (f) => setLanguage(parseStrings(new Uint8Array(await f.arrayBuffer())))}
            >
              Load matching HII strings
            </Upload>
            {language && <Badge>{language.language} · user-supplied labels</Badge>}
          </div>
          <p>
            Use the UCS-2 strings package from the same firmware and package list. Unrelated labels may
            be misleading.
          </p>
          <div className="filters">
            <Select
              label="Records"
              value={tab}
              onChange={setTab}
              options={['questions', 'stores', 'forms'].map((k) => [k, k + ' (' + doc[k].length + ')'])}
            />
            <input
              placeholder="Search ID, label, GUID or type"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {tab !== 'stores' && (
              <label>
                <input
                  type="checkbox"
                  checked={conditional}
                  onChange={(e) => setConditional(e.target.checked)}
                />
                Conditional only
              </label>
            )}
          </div>
          {list.slice(0, limit).map((r, i) => (
            <details key={tab + i}>
              <summary>
                {label(r.prompt ?? r.title)} {r.kind || 'Form'} #{r.id} {r.name}{' '}
                {r.conditions?.length ? ' · Conditional' : ''}
              </summary>
              <KeyValues
                pairs={[
                  ['Form set', r.formset],
                  ['Form', r.form],
                  ['Prompt string', r.prompt ?? r.title],
                  ['Store ID', r.store],
                  ['Raw store info', r.info],
                  ['Store GUID', r.guid],
                  ['Bytes', r.size],
                  ['Range', r.range],
                  ['Conditions', r.conditions && describe(r.conditions)],
                  [
                    'Flags',
                    r.prompt != null
                      ? [r.readOnly && 'Read-only', r.reset && 'Reset required']
                          .filter(Boolean)
                          .join(', ')
                      : null,
                  ],
                ].filter(([, v]) => v != null && v !== '')}
              />
              {r.options?.slice(0, 100).map((o, j) => (
                <p key={j}>
                  {label(o.text) || 'String #' + o.text} · {o.value} {describe(o.conditions)}
                </p>
              ))}
              {r.options?.length > 100 && <p>First 100 options shown.</p>}
            </details>
          ))}
          {!list.length && <p>No matching records.</p>}
          {limit < list.length && <Button onClick={() => setLimit(limit + 60)}>Show more</Button>}
        </Panel>
      )}
    </>
  )
}

export function Bench({ data, change, notify }) {
  const [running, setRunning] = useState(false)
  const [slot, setSlot] = useState('before')
  const [name, setName] = useState('')
  const worker = useRef()
  useEffect(() => () => worker.current?.terminate(), [])
  function run(file, filename) {
    setRunning(true)
    const job = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })
    worker.current = job
    job.onmessage = ({ data: result }) => {
      setRunning(false)
      job.terminate()
      if (result.error) return notify(result.error)
      const item = { ...result, time: new Date().toISOString(), name: name || filename || 'Local probe' }
      change({ [slot]: item }, 'Benchmark · ' + slot, item.name)
      setSlot(slot === 'before' ? 'after' : 'before')
      notify('Saved ' + slot + ' result')
    }
    job.onerror = () => {
      setRunning(false)
      notify('Benchmark failed')
      job.terminate()
    }
    job.postMessage({ file })
  }
  const { before, after } = data
  const keys = [...new Set([before, after].flatMap((r) => Object.keys(r?.metrics || {})))]
  return (
    <>
      <Panel title="Measurement source">
        <div className="inline">
          <Select
            label="Save result as"
            value={slot}
            disabled={running}
            onChange={setSlot}
            options={[
              ['before', 'Before'],
              ['after', 'After'],
            ]}
          />
          <input
            placeholder="Game or run label"
            maxLength={64}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Upload
            onError={notify}
            accept=".csv"
            max={20 * 1024 * 1024}
            disabled={running}
            onFile={async (f) => {
              const csv = await f.text()
              if (!csv.trim()) throw Error('Empty CSV')
              run(csv, f.name)
            }}
          >
            Import CSV
          </Upload>
          <Button primary icon={Play} disabled={running} onClick={() => run()}>
            {running ? 'Measuring…' : 'Run local probe'}
          </Button>
        </div>
        <p>
          Each run replaces the selected slot. The local test exercises this computer’s CPU and memory
          even in simulator mode. It uses 128 MiB and one worker. A short pattern check cannot establish
          full stability.
        </p>
        <details>
          <summary>Capture format and methodology</summary>
          <p>
            Use one PresentMon process and swap chain. Keep game, resolution, scene, capture settings and
            duration fixed. Compare repeated runs. Import MsBetweenPresents or FrameTime in milliseconds.
            Average FPS uses total time. Lows use the reciprocal mean of the slowest 1% and 0.1% of
            intervals (100 and 1,000 frames minimum).
          </p>
          <p>
            For external measurements, import comma-separated numeric samples using CpuTemperatureC,
            GpuTemperatureC, CpuPackageW, GpuPowerW, DpcDurationUs or DpcLatencyUs. Use Windows
            Performance Analyzer for DPC duration. Preserve the distinction between execution duration
            and latency.
          </p>
          <p>
            Local measurements include runtime and cache effects. Compare with the same app build. Follow
            up with a full memory test, sustained workloads and error log review.
          </p>
        </details>
      </Panel>
      <Panel
        title="Before and after"
        extra={
          <Button disabled={!keys.length} onClick={() => save('benchmark', { before, after })}>
            Export results
          </Button>
        }
      >
        {!keys.length ? (
          <div className="empty">
            <ChartNoAxesCombined /> Run a probe or import a capture to compare measured results.
          </div>
        ) : (
          <>
            <div className="comparison">
              <b>Metric</b>
              <b>Before</b>
              <b>After</b>
              <b>Δ</b>
            </div>
            <div className="comparison">
              <span>Source</span>
              {[before, after].map((r, i) => (
                <span key={i}>
                  {r?.name} {r?.application} {r?.frames > 0 && r.frames + ' frames'} {r && date(r.time)}
                </span>
              ))}
            </div>
            {keys.map((k) => {
              const a = before?.metrics[k],
                b = after?.metrics[k]
              return (
                <div className="comparison" key={k}>
                  <b>{k}</b>
                  <span>{a ?? '—'}</span>
                  <span>{b ?? '—'}</span>
                  <span>{a != null && b != null ? +(b - a).toFixed(3) : '—'}</span>
                </div>
              )
            })}
            {before?.application && after?.application && before.application !== after.application && (
              <p className="warning">Different applications. Repeat with the same workload.</p>
            )}
          </>
        )}
      </Panel>
    </>
  )
}
export function Settings({ hw, data, change, go }) {
  return (
    <div className="pair">
      <Panel title="Local storage">
        <p>
          Profiles, observations, recovery notes, 15 snapshots, two benchmark runs and 300 journal events
          are kept locally per hardware identity. Export important records before clearing app data.
        </p>
        <Button onClick={() => go('Change History')}>Open journal</Button>
      </Panel>
      <Panel title="Display">
        <Field label="Interface density">
          <Select
            label="Interface density"
            value={data.density || 'Comfortable'}
            options={['Comfortable', 'Compact']}
            onChange={(density) => change({ density })}
          />
        </Field>
        <KeyValues
          pairs={[
            ['Source', isSim(hw) ? 'Simulator' : 'Windows CIM'],
            ['Firmware access', 'Read-only'],
            ['Compatibility catalog', 'v' + version],
            ['Version', '0.1.0'],
          ]}
        />
      </Panel>
    </div>
  )
}
