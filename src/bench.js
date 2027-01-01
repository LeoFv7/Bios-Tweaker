import Papa from 'papaparse'
const mean = (a) => a.reduce((total, v) => total + v, 0) / a.length
const number = (v) => Number(v.toFixed(3))
const sensors = {
  DpcDurationUs: 'Longest DPC (µs)',
  CpuTemperatureC: 'Peak CPU (°C)',
  GpuTemperatureC: 'Peak GPU (°C)',
  CpuPackageW: 'Peak CPU (W)',
  GpuPowerW: 'Peak GPU (W)',
  DpcLatencyUs: 'Max DPC latency (µs)',
}
export function parseCapture(csv) {
  if (csv.length > 20 * 1024 * 1024) throw Error('CSV exceeds 20 MiB')
  const result = Papa.parse(csv.trim(), {
    header: true,
    skipEmptyLines: 'greedy',
    delimiter: ',',
    transformHeader: (h) => h.trim(),
  })
  const fields = result.meta.fields
  if (result.errors.length || !result.data.length || result.meta.renamedHeaders)
    throw Error('Check CSV headers, quoting and column counts.')
  const metrics = {},
    series = []
  const positive = (v) => v > 0 && Number.isFinite(v)
  const interval = ['MsBetweenPresents', 'FrameTime'].find((k) => fields.includes(k))
  if (interval) {
    const streams = new Set(
      result.data.map((row) => JSON.stringify([row.Application, row.ProcessID, row.SwapChainAddress])),
    )
    if (streams.size > 1) throw Error('Filter the capture to one application, process and swap chain.')
    for (const row of result.data) {
      const v = row[interval].trim()
      if (!series.length && ['', 'NA', '0', '0.0'].includes(v)) continue
      if (!positive(+v)) throw Error('Expected positive frame intervals in milliseconds.')
      series.push(+v)
    }
    if (series.length < 100) throw Error('Capture at least 100 valid frames.')
    const sorted = series.slice().sort((a, b) => b - a),
      average = mean(series)
    const low = (f) => number(1000 / mean(sorted.slice(0, Math.ceil(f * sorted.length))))
    metrics['Average FPS'] = number(1000 / average)
    metrics['1% low FPS'] = low(0.01)
    if (series.length >= 1000) metrics['0.1% low FPS'] = low(0.001)
    metrics['Frame time σ (ms)'] = number(Math.sqrt(mean(series.map((v) => (v - average) ** 2))))
    metrics['P99 frame time (ms)'] = number(sorted[Math.floor(series.length * 0.01)])
  }
  for (const [key, label] of Object.entries(sensors)) {
    if (!fields.includes(key)) continue
    let peak = -Infinity
    for (const row of result.data) {
      const value = row[key].trim()
      if (!value || value === 'NA') continue
      if (!Number.isFinite(+value) || +value < 0) throw Error('Invalid telemetry sample')
      peak = Math.max(peak, +value)
    }
    if (peak !== -Infinity) metrics[label] = number(peak)
  }
  if (!Object.keys(metrics).length) throw Error('No supported metrics found.')
  const trace = []
  const stride = Math.ceil(series.length / 240)
  for (let i = 0; i < series.length; i += stride) trace.push(number(mean(series.slice(i, i + stride))))
  return { metrics, trace, frames: series.length, application: result.data[0].Application || '' }
}
