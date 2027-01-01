export const sample = {
  board: {
    Manufacturer: 'Gigabyte Technology Co., Ltd.',
    Product: 'Z690 AORUS ELITE AX',
    Version: '1.0',
  },
  bios: { SMBIOSBIOSVersion: 'TEST-F1', Manufacturer: 'American Megatrends Inc.' },
  cpu: {
    Name: '12th Gen Intel(R) Core(TM) i7-12700K',
    ProcessorId: 'BFEBFBFF00090672',
    NumberOfCores: 12,
    NumberOfLogicalProcessors: 20,
  },
  type: 1,
  model: 'Test Desktop',
  vendor: 'Fixture',
  enclosure: [3],
  boot: '2026-01-01T00:00:00Z',
  firmware: 2,
  graphics: [{ Name: 'Intel Arc A770', DriverVersion: 'fixture' }],
  memory: [
    {
      PartNumber: 'TEST KIT',
      DeviceLocator: 'A2',
      Capacity: 17179869184,
      ConfiguredClockSpeed: 4800,
      SMBIOSMemoryType: 34,
    },
  ],
  provider: 'Test enumeration',
  attributes: [{ name: 'IntelTurboBoost', value: 'Disabled', choices: ['Enabled', 'Disabled'] }],
}
