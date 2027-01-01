import React, { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Cpu,
  LayoutDashboard,
  MonitorCog,
  CircuitBoard,
  MemoryStick,
  Gpu,
  SlidersHorizontal,
  Layers3,
  Gamepad2,
  ChartNoAxesCombined,
  DatabaseBackup,
  BookOpenCheck,
  History,
  Settings2,
  ShieldCheck,
  Search,
  RefreshCw,
  ArrowUpRight,
  ChevronRight,
  ArrowRight,
  FlaskConical,
  PanelLeft,
} from 'lucide-react'
import '@fontsource-variable/inter'
import './style.css'
import { guides, guideFor } from './guides'
import { sources } from './sources'
import { catalog, presets, byId, goals } from './catalog'
import { isSim, fixture, fixtures, normalize, identity, summary, identified } from './hardware'
import { compatible, evaluate, simulate, snapshot, verify } from './engine'
import { Profiles, Bench, Recovery, Explorer, Settings, HistoryView, Hardware, Firmware } from './pages'
import { Button, Panel, Badge, Modal, Field, Select, Details, KeyValues } from './ui'

const nav = [
  [
    'Workspace',
    [
      ['Dashboard', LayoutDashboard],
      ['Hardware Detection', MonitorCog],
      ['BIOS Overview', CircuitBoard],
    ],
  ],
  [
    'Optimization',
    [
      ['CPU Optimization', Cpu, 'CPU'],
      ['Memory Optimization', MemoryStick, 'Memory'],
      ['GPU & PCIe', Gpu, 'GPU'],
      ['Platform Optimization', SlidersHorizontal, 'Platform'],
      ['Hidden Settings', Layers3],
    ],
  ],
  [
    'Tools',
    [
      ['Gaming Profiles', Gamepad2],
      ['Benchmark Center', ChartNoAxesCombined],
      ['Backup & Recovery', DatabaseBackup],
      ['Compatibility Database', BookOpenCheck],
      ['Change History', History],
    ],
  ],
]
const categories = nav.flatMap((n) => n[1])
const icons = { CPU: Cpu, Memory: MemoryStick, GPU: Gpu, Platform: SlidersHorizontal }
const colors = { CPU: 'mint', Memory: 'violet', GPU: 'blue', Platform: 'gold' }
const windows = window.desktop?.windows
const getStore = (key) => JSON.parse(localStorage.getItem(key) || '{}')
const storeKey = (h) => 'bios-v1-' + identity(h)
const desktopName = (h) =>
  isSim(h) ? h.socket + ' simulator' : h.desktop ? 'Windows desktop' : 'Inspection only'

function App() {
  const [page, setPage] = useState('Dashboard')
  const [hw, setHw] = useState(windows ? null : fixture('am5'))
  const [data, setData] = useState(() => (hw ? getStore(storeKey(hw)) : {}))
  const [dialog, setDialog] = useState('')
  const [query, setQuery] = useState('')
  const [risk, setRisk] = useState('All risks')
  const [group, setGroup] = useState('All categories')
  const [goal, setGoal] = useState('All goals')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [collapsed, setCollapsed] = useState(false)
  const [scanned, setScanned] = useState(new Date())
  const [changed, setChanged] = useState(0)
  const main = useRef()
  const timer = useRef()
  function notify(msg) {
    setNotice(msg)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setNotice(''), 4200)
  }
  function go(name, search = '') {
    setPage(name)
    setDialog('')
    setQuery(search)
    setRisk('All risks')
    setGoal('All goals')
    setGroup('All categories')
    main.current?.scrollTo(0, 0)
  }
  function persist(h, prev, patch, action, detail = '') {
    const next = { ...prev, ...patch }
    if (action)
      next.history = [
        { time: new Date().toISOString(), action, detail, source: h.source },
        ...(prev.history || []),
      ].slice(0, 300)
    localStorage.setItem(storeKey(h), JSON.stringify(next))
    return next
  }
  function change(patch, action, detail) {
    const next = persist(hw, data, patch, action, detail)
    setData(next)
    return next
  }
  async function scan(source) {
    if (busy) return
    setBusy(true)
    setError('')
    setDialog('')
    try {
      const h = source === 'windows' ? normalize(await window.desktop.scan()) : fixture(source)
      const previous = getStore(storeKey(h))
      const sameBoot = h.boot && h.boot === previous.boot
      const observations = sameBoot ? previous.observations : {}
      const next = persist(
        h,
        previous,
        { boot: h.boot, observations },
        'Inventory scanned',
        h.board + ' · ' + h.bios,
      )
      setHw(h)
      setData(next)
      setScanned(new Date())
      setChanged((v) => v + 1)
      go('Dashboard')
      notify(isSim(h) ? 'Simulator loaded' : 'Read-only inventory complete')
    } catch (e) {
      setError(
        'Inventory unavailable. Check Windows PowerShell, CIM access and local storage. ' + e.message,
      )
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    if (windows) scan('windows')
    function key(e) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault()
        go('Compatibility Database')
        requestAnimationFrame(() => document.querySelector('.catalog-search')?.focus())
      }
    }
    const failure = (e) => notify(e.reason?.message || e.message || 'Operation failed')
    window.addEventListener('keydown', key)
    window.addEventListener('unhandledrejection', failure)
    window.addEventListener('error', failure)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('error', failure)
      window.removeEventListener('unhandledrejection', failure)
    }
  }, [])
  const sourceSelector = (
    <Select
      label="Inventory source"
      value={hw?.source || 'windows'}
      disabled={busy}
      onChange={scan}
      options={[
        ...(windows ? [['windows', 'This PC · Windows']] : []),
        ...Object.entries(fixtures).map(([id, f]) => [id, f[2] + ' simulator']),
      ]}
    />
  )
  if (!hw)
    return (
      <div className="splash">
        <Cpu size={44} />
        <h2>{busy ? 'Scanning Windows hardware…' : 'Hardware detection'}</h2>
        {error && <p>{error}</p>}
        {!busy && (
          <>
            <Button onClick={() => scan('windows')}>Retry scan</Button>
            {sourceSelector}
          </>
        )}
      </div>
    )
  const rows = evaluate(hw, data)
  const profiles = [...presets, ...(data.profiles || [])]
  const active = profiles.find((p) => p.name === data.active && compatible(p, hw)) || presets[0]
  const profileRows = active.ids
    .map((id) => rows.find((r) => r.id === id))
    .filter((r) => r && r.status !== 'Unsupported')
  const review = profileRows
    .filter((s) => s.target)
    .sort((a, b) => Number(b.ready) - Number(a.ready) || Number(a.matched) - Number(b.matched))
  const shared = {
    hw,
    data,
    rows,
    profiles,
    active,
    change,
    go,
    notify,
    open: setDialog,
    close: () => setDialog(''),
    scan,
  }
  const selected = categories.find((c) => c[0] === page)
  const category = selected?.[2]
  const filter = category || page === 'Compatibility Database'
  const filtered = rows.filter(
    (r) =>
      (!category || r.group === category) &&
      (group === 'All categories' || r.group === group) &&
      (risk === 'All risks' || r.risk === risk) &&
      (goal === 'All goals' || r.goal === goal) &&
      [r.label, r.group, r.goal, r.family, r.status, r.id, r.impact]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase()),
  )
  const pages = {
    'Gaming Profiles': Profiles,
    'Benchmark Center': Bench,
    'Backup & Recovery': Recovery,
    'Hidden Settings': Explorer,
    Settings,
    'Change History': HistoryView,
    'Hardware Detection': Hardware,
    'BIOS Overview': Firmware,
  }
  const Page = pages[page]
  return (
    <div className={'shell ' + (collapsed ? 'mini ' : '') + (data.density === 'Compact' ? 'dense' : '')}>
      <aside>
        <div className="brand">
          <span className="mark">
            <Cpu size={25} strokeWidth={2.3} />
          </span>
          <b>
            BIOS<span>Tweaker</span>
          </b>
        </div>
        <nav>
          {nav.map(([name, list]) => (
            <section key={name}>
              <small>{name}</small>
              {list.map(([p, I]) => (
                <button title={p} key={p} className={page === p ? 'active' : ''} onClick={() => go(p)}>
                  <I />
                  {p}
                </button>
              ))}
            </section>
          ))}
        </nav>
        <footer>
          <button
            className={page === 'Settings' ? 'active' : ''}
            onClick={() => go('Settings')}
            title="Settings"
          >
            <Settings2 />
            Settings
          </button>
          <div className="version">
            BIOS Tweaker <span>v0.1.0</span>
          </div>
        </footer>
      </aside>
      <div className="body">
        <header>
          <button className="bare" onClick={() => setCollapsed(!collapsed)} title="Toggle sidebar">
            <PanelLeft />
          </button>
          <span className="crumb">
            {nav.find((s) => s[1].some((c) => c[0] === page))?.[0] || 'System'} <ChevronRight />{' '}
            <b>{page}</b>
          </span>
          <div className="spacer" />
          <button
            className="search"
            title="Search catalog"
            onClick={() => {
              go('Compatibility Database')
              requestAnimationFrame(() => document.querySelector('.catalog-search')?.focus())
            }}
          >
            <Search />
            Search settings<kbd>Ctrl K</kbd>
          </button>
          <span className="mode" title="The app cannot write firmware">
            <ShieldCheck />
            Read-only
          </span>
          <span className="source">
            {isSim(hw) ? <FlaskConical /> : <MonitorCog />}
            {sourceSelector}
          </span>
        </header>
        <main ref={main} key={changed}>
          <div className="content">
            <div className="title">
              <h1>{page === 'Hidden Settings' ? 'Hidden Settings Explorer' : page}</h1>
              <div className="spacer" />
              {page === 'Dashboard' && (
                <>
                  <span className="time">
                    Last scan {scanned.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <Button primary icon={RefreshCw} disabled={busy} onClick={() => scan(hw.source)}>
                    {busy ? 'Scanning…' : 'Rescan'}
                  </Button>
                </>
              )}
              {page !== 'Dashboard' && isSim(hw) && <Badge color="gold">Simulation</Badge>}
            </div>
            {error && <p className="warning">{error}</p>}
            {!hw.desktop && (
              <p className="warning">
                Desktop chassis unconfirmed. Inventory only. Select a simulator to explore settings.
              </p>
            )}
            {data.pending && (
              <button className="warning pending" onClick={() => go('Backup & Recovery')}>
                {byId[data.pending.id].label} ·{' '}
                {isSim(hw) ? 'Simulated reboot pending' : verify(hw, data)} <ArrowRight />
              </button>
            )}
            {page === 'Dashboard' && <Dashboard {...shared} review={review} />}
            {filter && (
              <>
                {!category && (
                  <Panel
                    title="Motherboard documentation"
                    extra={<Badge>{guideFor(hw) ? 'Model guide found' : 'Generic inventory'}</Badge>}
                  >
                    <p>
                      Match the exact model, board revision and BIOS menu before using a manual guide.
                      Automatic writes have no verified targets.
                    </p>
                    {guides.map((g) => (
                      <details key={g.manual}>
                        <summary>
                          {g.brand} · {g.models[0]} · {g.socket}
                        </summary>
                        <p>{g.recovery}</p>
                        <code>{sources[g.manual]}</code>
                        {Object.entries(g.paths).map(([id, path]) => (
                          <div key={id}>
                            <p>{path[0]}</p>
                            <code>{sources[path[1]]}</code>
                          </div>
                        ))}
                      </details>
                    ))}
                  </Panel>
                )}
                <div className="filters">
                  <label className="input">
                    <Search />
                    <input
                      className="catalog-search"
                      placeholder="Search settings…"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </label>
                  {!category && (
                    <Select
                      label="Category"
                      value={group}
                      options={['All categories', ...Object.keys(icons)]}
                      onChange={setGroup}
                    />
                  )}
                  <Select
                    label="Goal"
                    value={goal}
                    options={['All goals', ...goals]}
                    onChange={setGoal}
                  />
                  <Select
                    label="Risk"
                    value={risk}
                    options={['All risks', 'Low', 'Medium', 'High']}
                    onChange={setRisk}
                  />
                </div>
                <Panel title={filtered.length + ' settings'} extra={<span>Catalog v1</span>}>
                  <SettingRows list={filtered} open={setDialog} />
                </Panel>
              </>
            )}
            {Page && <Page {...shared} />}
          </div>
        </main>
      </div>
      {dialog && <SettingModal {...shared} row={rows.find((r) => r.id === dialog)} />}
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
      {busy && (
        <div className="veil">
          <span>Scanning hardware…</span>
        </div>
      )}
    </div>
  )
}

function Dashboard({ hw, go, review, active, open }) {
  return (
    <>
      <div className="hero">
        <div className="eyebrow">
          <Gamepad2 /> Active profile
        </div>
        <h2>{active.name}</h2>
        <p>{active.description || 'Custom selection of ' + active.ids.length + ' settings'}</p>
        <Button onClick={() => go('Gaming Profiles')}>
          Manage profiles <ArrowRight />
        </Button>
      </div>
      <div className="sectionTitle">
        <h2>System overview</h2>
        <button className="link" onClick={() => go('Hardware Detection')}>
          Hardware details <ArrowUpRight />
        </button>
      </div>
      <div className="cards">
        {summary(hw).map(([label, model, specs], i) => {
          const I = [Cpu, CircuitBoard, MemoryStick, Gpu][i]
          return (
            <button className="stat" key={label} onClick={() => go('Hardware Detection')}>
              <div>
                <span className={'icon ' + ['mint', 'blue', 'violet', 'gold'][i]}>
                  <I />
                </span>
                {label}
              </div>
              <strong title={model}>{model || 'Unknown'}</strong>
              <span>{specs || 'Unknown'}</span>
            </button>
          )
        })}
      </div>
      <div className="dashgrid">
        <Panel
          title="Optimization review"
          extra={
            <button className="link" onClick={() => go('Compatibility Database')}>
              View all <ArrowUpRight />
            </button>
          }
        >
          <SettingRows list={review.slice(0, 4)} open={open} compact />
        </Panel>
        <Panel title="Firmware" extra={<ShieldCheck className="accent" />}>
          <KeyValues
            pairs={[
              ['Source', desktopName(hw)],
              ['BIOS version', hw.bios],
              ['Vendor', hw.implementation],
              ['Boot mode', hw.firmware],
              ['Board revision', hw.revision],
            ]}
          />
          <Button icon={CircuitBoard} onClick={() => go('BIOS Overview')}>
            BIOS overview <ChevronRight />
          </Button>
        </Panel>
      </div>
    </>
  )
}
function SettingRows({ list, open, compact }) {
  if (!list.length)
    return (
      <p className="empty">
        {compact ? 'No additional targets in this profile.' : 'No matching settings.'}
      </p>
    )
  return (
    <div className={'rows ' + (compact ? 'compact' : '')}>
      <div className="row labels">
        <span>Setting</span>
        <span>Current</span>
        <span>Target</span>
        {!compact && <span>Access</span>}
        <span>Risk</span>
        <span />
      </div>
      {list.map((s) => {
        const I = icons[s.group]
        return (
          <button className="row" key={s.id} onClick={() => open(s.id)} title={s.impact}>
            <b>
              <span className={'icon ' + colors[s.group]}>
                <I />
              </span>
              {s.label}
            </b>
            <span>{s.current}</span>
            <span className={s.ready || s.matched ? 'accent' : ''}>
              {s.status === 'Unsupported' ? '—' : s.target || 'Keep'}
            </span>
            {!compact && <span>{s.status}</span>}
            <Badge color={s.risk === 'High' ? 'red' : s.risk === 'Medium' ? 'gold' : 'mint'}>
              {s.risk}
            </Badge>
            <ChevronRight />
          </button>
        )
      })}
    </div>
  )
}

function SettingModal({ row: s, hw, data, change, close, notify, go }) {
  const [confirm, setConfirm] = useState(false)
  const [value, setValue] = useState(s.current)
  const [checked, setChecked] = useState(Boolean(data.observations?.[s.id]?.confirmed))
  const [reference, setReference] = useState(data.observations?.[s.id]?.reference || '')
  const sim = isSim(hw),
    reading = hw.readings[s.id]
  const unchanged = (data.observations?.[s.id]?.reference || '') === reference && value === s.current
  function record() {
    const obs = { value: value.trim(), confirmed: checked, reference: reference.trim() }
    change(
      { observations: { ...data.observations, [s.id]: obs } },
      'User observation',
      s.label + ' · ' + value + ' · ' + reference,
    )
    setConfirm(false)
    notify('Observation saved for this boot')
  }
  function plan() {
    const before = snapshot(hw, data)
    const patch = sim
      ? simulate(hw, data, s.id, confirm)
      : {
          pending: {
            id: s.id,
            before: s.current,
            target: s.target,
            boot: hw.boot,
            reference: data.observations[s.id].reference,
          },
        }
    change(
      { ...patch, backups: [before, ...(data.backups || [])].slice(0, 15) },
      sim ? 'Simulated change' : 'Manual plan recorded',
      s.label + ' · ' + s.current + ' → ' + s.target,
    )
    go('Backup & Recovery')
  }
  return (
    <Modal title={s.label} close={close}>
      <div className="inline">
        <Badge>{s.status}</Badge>
        <Badge>{s.risk} risk</Badge>
        <Badge>{s.goal}</Badge>
      </div>
      <Details row={s} />
      {reading?.name && (
        <p>
          Vendor field · {reading.name} · {reading.choices.join(' / ') || 'Choices unavailable'}
        </p>
      )}
      {s.blocked.length > 0 && <p className="warning">{s.blocked.join(' · ')}</p>}
      {!sim && identified(hw) && s.status !== 'Unsupported' && (
        <div className="box">
          <h3>Document setup observation</h3>
          <Field label="Current value from BIOS (use exact spelling)">
            <input
              disabled={!!reading}
              value={value}
              maxLength={64}
              onChange={(e) => {
                setValue(e.target.value)
                setChecked(false)
              }}
            />
          </Field>
          <Field label="Board manual, revision and menu path">
            <input
              placeholder="Reference for this firmware"
              value={reference}
              maxLength={200}
              onChange={(e) => {
                setReference(e.target.value)
                setChecked(false)
              }}
            />
          </Field>
          {s.target && (
            <label>
              <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />I
              checked the exact desktop, BIOS release, documented target, prerequisites and recovery
              procedure.
            </label>
          )}
          <Button disabled={!value.trim() || value === 'Unknown' || !reference.trim()} onClick={record}>
            Save observation
          </Button>
        </div>
      )}
      {s.matched && <p className="accent">Current value matches the target.</p>}
      {s.ready && unchanged && (sim || checked) && !data.pending && (
        <div className="box">
          <label>
            <input type="checkbox" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} />
            {sim
              ? 'Confirm a simulator-only change. The fixture can be rolled back.'
              : 'Save a checklist and baseline. I will make and verify the documented change myself in BIOS.'}
          </label>
          <Button primary disabled={!confirm} onClick={plan}>
            {sim ? 'Simulate change' : 'Create manual plan'}
          </Button>
        </div>
      )}
    </Modal>
  )
}

createRoot(document.getElementById('root')).render(<App />)
