// Model-specific documentation pointers. Never use this table to authorize writes.
export const guides = [
  {
    brand: 'ASUS',
    models: ['ROG STRIX B650E-F GAMING WIFI'],
    chipset: 'B650E',
    socket: 'AM5',
    manual: 'asusmanual',
    recovery:
      'E23880 §1-16 identifies the CLRTC header. The BIOS update chapter identifies the dedicated FlashBack port and status LED.',
    paths: {
      expo: [
        'Advanced mode → Ai Tweaker → Ai Overclock Tuner. Check EXPO I against the validated kit.',
        'asusoc',
        'EXPO I',
      ],
      bar: ['EZ Mode → Resize BAR. Verify the result in GPU driver information.', 'asus'],
    },
  },
  {
    brand: 'MSI',
    models: ['MAG B550 TOMAHAWK', 'MAG B550 TOMAHAWK (MS-7C91)'],
    chipset: 'B550',
    socket: 'AM4',
    manual: 'msimanual',
    recovery:
      'See JBAT1 on page 25 and the dedicated Flash BIOS port on page 33. Match the board name including any suffix before following the manual.',
    paths: {
      xmp: [
        'EZ Mode → A-XMP Profile, or Advanced → OC → A-XMP. Only select a profile present on the kit.',
        'msimanual',
      ],
    },
  },
  {
    brand: 'Gigabyte',
    models: ['Z690 AORUS ELITE AX'],
    chipset: 'Z690',
    socket: 'LGA1700',
    manual: 'gbmanual',
    recovery:
      'Rev. 1.x support manual, connector 18 is CLR_CMOS. See connector 21 for Q-Flash Plus and the required port.',
    paths: {
      turbo: [
        'Tweaker → Advanced CPU Settings → Intel Turbo Boost Technology. Leave per-core ratios at stock.',
        'gbbios',
      ],
      hwp: ['Tweaker → Advanced CPU Settings → Intel Speed Shift Technology.', 'gbbios'],
      xmp: [
        'Tweaker → Extreme Memory Profile (X.M.P.) → Profile1. Confirm the module rating and system limits.',
        'gbbios',
        'Profile1',
      ],
      decode: ['Settings → IO Ports → Above 4G Decoding. Verify 64-bit resource support.', 'gbbios'],
    },
  },
  {
    brand: 'ASRock',
    models: ['B650M PRO RS', 'B650M PRO RS WIFI'],
    chipset: 'B650',
    socket: 'AM5',
    manual: 'asrockrs',
    recovery:
      'See layout item 17 for CLRCMOS1 and the BIOS Flashback Button section for the exact rear port on the WiFi or standard model.',
    paths: {
      boost: [
        'Advanced → AMD CBS → CPU Common Options → Core Performance Boost. This guide lists Auto and Disabled. Auto returns control to the firmware.',
        'asrockbios',
        'Auto',
      ],
      decode: ['Advanced → PCI Configuration → Above 4G Decoding.', 'asrockbios'],
      bar: ['Advanced → PCI Configuration → Re-Size BAR Support.', 'asrockbios'],
    },
  },
  {
    brand: 'ASRock',
    models: ['Z790 PG LIGHTNING'],
    chipset: 'Z790',
    socket: 'LGA1700',
    manual: 'z790',
    recovery:
      'See layout item 22 and the Clear CMOS Jumper section for CLRMOS1. Check the manual’s exception for a recent firmware update.',
    paths: {
      turbo: ['OC Tweaker → CPU Configuration → Intel Turbo Boost Technology.', 'asrockintel'],
      hwp: [
        'OC Tweaker → CPU Configuration → Intel Speed Shift Technology. Check whether the control is grayed out.',
        'asrockintel',
      ],
      decode: [
        'Advanced → Chipset Configuration → Above 4G Decoding. The 2048 MB aperture setting can prevent this.',
        'asrockintel',
      ],
      bar: ['Advanced → Chipset Configuration → C.A.M (Clever Access Memory).', 'asrockintel'],
      xmp: [
        'OC Tweaker → DRAM Configuration → DRAM Timing Configuration → Load XMP Setting.',
        'asrockintel',
        'XMP 3.0 Profile 1',
      ],
    },
  },
]
export function guideFor(h) {
  return guides.find((g) => g.brand === h.brand && g.models.includes(h.board?.trim().toUpperCase()))
}
