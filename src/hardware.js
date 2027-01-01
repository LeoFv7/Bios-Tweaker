import { guideFor } from './guides.js'
const clean = (value) => {
  const result = String(value ?? '').trim()
  return /^(?:unknown|n\/a|default string|base board .*|to be filled by o\.e\.m\.|system product name|none|not specified|x\.x|rev x\.0x|0+)$/i.test(
    result,
  )
    ? ''
    : result
}

export const brands = {
  ASUS: /asustek|asus/i,
  MSI: /micro-star|\bmsi\b/i,
  Gigabyte: /gigabyte/i,
  ASRock: /asrock/i,
  Dell: /dell/i,
  HP: /hewlett|^hp\b/i,
  Lenovo: /lenovo/i,
}
const aliases = {
  turbo: ['IntelTurboBoost', 'TurboMode', 'Turbo Boost', 'Intel(R) Turbo Boost Technology'],
  hwp: ['Intel Speed Shift Technology', 'IntelSpeedShift'],
  ht: ['HyperThreading', 'Hyper-Threading'],
  boost: ['Core Performance Boost'],
  cppc: ['CPPC'],
  preferred: ['CPPC Preferred Cores'],
  decode: ['Above 4G Decoding'],
  bar: ['Resizable BAR', 'Re-Size BAR Support'],
  xmp: ['XMP'],
  expo: ['EXPO'],
  smt: ['SMT'],
  idle: ['CStatesCtrl'],
}
export function vendorReadings(attributes) {
  const readings = {}
  for (const [id, names] of Object.entries(aliases)) {
    const hits = attributes.filter((a) => names.some((n) => n.toLowerCase() === a.name?.toLowerCase()))
    if (hits.length !== 1 || !clean(hits[0].value)) continue
    const { name, value, choices } = hits[0]
    readings[id] = { name, value: clean(value), choices: (choices ?? []).map(clean).filter(Boolean) }
  }
  return readings
}
export function normalize(r) {
  if (!r.board || !r.bios || !r.cpu || !Array.isArray(r.memory) || !Array.isArray(r.graphics)) {
    throw Error('Incomplete Windows inventory')
  }
  const { board, bios, cpu } = r
  const brand =
    Object.keys(brands).find((b) => brands[b].test(board.Manufacturer)) || clean(board.Manufacturer)
  const guide = guideFor({ brand, board: board.Product })
  const desktop =
    !/mobile|laptop|notebook/i.test(cpu.Name) &&
    [1, 3].includes(r.type) &&
    r.enclosure?.length > 0 &&
    r.enclosure.every((code) => [3, 4, 5, 6, 7, 13, 15, 35, 36].includes(code)) &&
    !/laptop|notebook|virtual machine|vmware|virtualbox|qemu|kvm/i.test(r.vendor + ' ' + r.model)
  const signature = cpu.ProcessorId?.match(/^[\da-f]{16}$/i)?.[0].slice(-8)
  const bridges = (r.bridges ?? []).map((b) => [b.Name, b.HardwareID?.[0]].filter(Boolean).join(' · '))
  const memory = r.memory.map((d) => ({
    slot: clean(d.DeviceLocator),
    part: clean(d.PartNumber),
    manufacturer: clean(d.Manufacturer),
    gb: Number(d.Capacity) / 2 ** 30,
    speed: d.ConfiguredClockSpeed || '',
    kind: { 26: 'DDR4', 34: 'DDR5' }[d.SMBIOSMemoryType] || 'Unknown',
  }))
  const cpuName = clean(cpu.Name)
  return {
    source: 'windows',
    desktop,
    vendor: r.vendor,
    model: r.model,
    brand,
    board: clean(board.Product),
    revision: clean(board.Version),
    bios: clean(bios.SMBIOSBIOSVersion),
    implementation: clean(bios.Manufacturer),
    firmware: { 1: 'Legacy', 2: 'UEFI' }[r.firmware] || 'Unknown',
    boot: r.boot,
    cpu: cpuName,
    family: /Ryzen/i.test(cpuName) ? 'AMD' : /Intel.*Core/i.test(cpuName) ? 'Intel' : '',
    socket: guide?.socket || clean(cpu.SocketDesignation),
    cores: cpu.NumberOfCores,
    threads: cpu.NumberOfLogicalProcessors,
    stepping:
      cpu.Stepping?.trim() ||
      (signature && !/^0+$/.test(signature) ? String(parseInt(signature.at(-1), 16)) : ''),
    bridges,
    chipset:
      guide?.chipset ||
      bridges.map((s) => s.match(/\b(?:[ABX][3568]\d0E?|[BHQZW][3678]\d0)\b/i)?.[0]).find(Boolean) ||
      '',
    memory,
    gpus: r.graphics.map((g) => ({ name: clean(g.Name), driver: clean(g.DriverVersion) })),
    guide: guide?.manual,
    provider: r.provider,
    readings: vendorReadings(r.attributes ?? []),
  }
}
export const fixtures = {
  am5: [
    'AMD Ryzen 7 7800X3D',
    8,
    'AM5',
    'ASUS',
    'ROG STRIX B650E-F GAMING WIFI',
    'B650E',
    'DDR5',
    6000,
    'NVIDIA GeForce RTX 4070 Ti',
  ],
  am4: [
    'AMD Ryzen 5 5600X',
    6,
    'AM4',
    'MSI',
    'MAG B550 TOMAHAWK',
    'B550',
    'DDR4',
    3200,
    'AMD Radeon RX 6700 XT',
  ],
  intel: [
    'Intel Core i7-12700K',
    12,
    'LGA1700',
    'Gigabyte',
    'Z690 AORUS ELITE AX',
    'Z690',
    'DDR5',
    5200,
    'Intel Arc A770',
  ],
}
export function fixture(id) {
  const [cpu, cores, socket, brand, board, chipset, kind, speed, gpu] = fixtures[id]
  const family = id === 'intel' ? 'Intel' : 'AMD'
  const values = {
    decode: 'Enabled',
    bar: 'Disabled',
    idle: 'Auto',
    generation: 'Auto',
    aspm: 'Auto',
    ...(id === 'am5' ? { expo: 'Disabled' } : { xmp: 'Disabled' }),
    ...(family === 'Intel'
      ? { turbo: 'Disabled', ht: 'Enabled', hwp: 'Disabled' }
      : { boost: 'Enabled', cppc: 'Disabled', preferred: 'Disabled', pbo: 'Auto', smt: 'Enabled' }),
  }
  const guide = guideFor({ brand, board })
  return {
    source: id,
    guide: guide?.manual,
    desktop: true,
    brand,
    board,
    chipset,
    cpu,
    cores,
    socket,
    family,
    threads: id === 'intel' ? 20 : cores * 2,
    stepping: 'SIM-2',
    firmware: 'UEFI',
    implementation: 'AMI (fixture)',
    revision: 'SIM-1',
    bios: 'SIM-1.0',
    boot: 'fixture',
    provider: 'Simulated firmware',
    bridges: [],
    memory: ['A2', 'B2'].map((slot) => ({ slot, gb: 16, kind, speed, part: 'Fixture ' + kind })),
    gpus: [{ name: gpu, driver: 'Simulated' }],
    readings: Object.fromEntries(
      Object.entries(values).map(([key, value]) => [key, { value, choices: [] }]),
    ),
  }
}
export const isSim = (h) => h.source !== 'windows'
export function identity(h) {
  return JSON.stringify([
    h.source,
    h.brand,
    h.board,
    h.revision,
    h.bios,
    h.implementation,
    h.cpu,
    h.stepping,
    h.socket,
    h.memory.map((m) => [m.slot, m.part, m.kind, m.gb]).sort(),
    h.gpus.map((g) => g.name).sort(),
  ])
}
export const identified = (h) =>
  Boolean(
    h.desktop &&
    h.brand &&
    h.board &&
    h.revision &&
    h.bios &&
    h.cpu &&
    h.stepping !== '' &&
    h.stepping != null &&
    h.implementation,
  )
export function summary(h) {
  const dimms = h.memory
  const gb = dimms.reduce((sum, m) => sum + m.gb, 0)
  return [
    [
      'Processor',
      h.cpu,
      [h.cores && h.cores + ' cores', h.threads && h.threads + ' threads'].filter(Boolean).join(' · '),
    ],
    ['Motherboard', h.board, [h.brand, h.chipset, h.socket].filter(Boolean).join(' · ')],
    [
      'Memory',
      gb ? gb + ' GB ' + [...new Set(dimms.map((m) => m.kind))].join('/') : '',
      [
        dimms.length + ' DIMMs',
        ...new Set(dimms.map((m) => m.speed && m.speed + ' MT/s').filter(Boolean)),
      ].join(' · '),
    ],
    ['Graphics', h.gpus[0]?.name, h.gpus.length > 1 ? h.gpus.length + ' adapters' : h.gpus[0]?.driver],
  ]
}
