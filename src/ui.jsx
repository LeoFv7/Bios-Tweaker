import React, { useEffect, useRef } from 'react'
import { ChevronDown, X, FileUp } from 'lucide-react'
import { sources } from './sources'
import { byId } from './catalog'

export function Button({ icon: I, primary, children, ...props }) {
  return (
    <button className={primary ? 'btn primary' : 'btn'} {...props}>
      {I && <I />}
      {children}
    </button>
  )
}
export function Badge({ color = 'blue', children }) {
  return <span className={'badge ' + color}>{children}</span>
}
export function Panel({ title, extra, children }) {
  return (
    <section className="panel">
      <div className="panelhead">
        <h2>{title}</h2>
        {extra}
      </div>
      {children}
    </section>
  )
}
export function Field({ label, children }) {
  return (
    <label className="field">
      {label}
      {children}
    </label>
  )
}
export function Select({ value, onChange, options, label, disabled }) {
  return (
    <span className="select">
      <select
        aria-label={label}
        title={label}
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((o) =>
          Array.isArray(o) ? (
            <option key={o[0]} value={o[0]}>
              {o[1]}
            </option>
          ) : (
            <option key={o}>{o}</option>
          ),
        )}
      </select>
      <ChevronDown />
    </span>
  )
}
export function Modal({ title, close, children }) {
  const ref = useRef()
  useEffect(() => {
    ref.current.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div>
        <div className="panelhead">
          <h2>{title}</h2>
          <button className="bare" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function KeyValues({ pairs }) {
  return (
    <dl>
      {pairs.map(([k, v], i) => (
        <div key={i}>
          <dt>{k}</dt>
          <dd>{v === undefined || v === null || v === '' ? 'Unknown' : v}</dd>
        </div>
      ))}
    </dl>
  )
}
export function Details({ row: s }) {
  return (
    <>
      <KeyValues
        pairs={[
          ['Current', s.current + ' · ' + s.origin],
          ['Conditional target', s.target || 'Keep current'],
          ['Platform', s.family === 'All' ? 'Desktop · verify model' : s.family + ' desktop'],
          ['Dependencies', s.depends.map((id) => byId[id].label).join(', ') || 'See prerequisites'],
          ['Reboot', s.target ? 'Required' : 'Firmware dependent'],
          ['Automatic write', 'Unavailable'],
        ]}
      />
      <h3>{s.target ? 'Potential effect' : 'Technical context'}</h3>
      <p>{s.impact}</p>
      {s.path && (
        <>
          <h3>Model guide</h3>
          <p>{s.path} Confirm the menu and values on your exact revision and BIOS.</p>
        </>
      )}
      <h3>Prerequisites and risk</h3>
      <p>{s.requirement}</p>
      <p>
        {s.group === 'Memory'
          ? 'Check DIMM temperatures, memory errors and controller stability.'
          : s.group === 'GPU'
            ? 'Verify display output, link stability and idle power.'
            : 'Monitor temperature, power, errors and resume behavior.'}
      </p>
      <details>
        <summary>Evidence and references ({s.sources.length})</summary>
        <p>Technical context only. Verify support in your board manual. Game impact is unmeasured.</p>
        {s.sources.map((key) => (
          <code key={key}>{sources[key]}</code>
        ))}
        {!s.sources.length && <p>Setting-specific documentation pending.</p>}
      </details>
    </>
  )
}
export const date = (t) => new Date(t).toLocaleString()
export async function save(key, value) {
  const name = 'bios-' + key + '.json',
    text = JSON.stringify(value, null, 2)
  if (window.desktop) return window.desktop.save(name, text)
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
export function Upload({ accept, onFile, onError, children, max = 65536, disabled }) {
  const ref = useRef()
  return (
    <>
      <Button icon={FileUp} disabled={disabled} onClick={() => ref.current.click()}>
        {children}
      </Button>
      <input
        hidden
        type="file"
        ref={ref}
        accept={accept}
        onChange={async (e) => {
          const file = e.target.files[0]
          e.target.value = ''
          if (!file) return
          try {
            if (file.size > max) throw Error('File exceeds ' + max / 1024 + ' KiB.')
            await onFile(file)
          } catch (error) {
            onError(error.message)
          }
        }}
      />
    </>
  )
}
