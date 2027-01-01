# BIOS Tweaker 0.1.0 development record

## Implemented

- Windows x64 Electron app, per-user NSIS installer and uninstaller, isolated IPC, local resources and structured transaction journal.
- Read-only PowerShell/CIM scanner for board, reported revision, firmware, boot mode, processor and stepping, DIMM topology, GPU and chipset evidence. The scanner filters supported Dell, HP and Lenovo WMI names and reports unknown values when unavailable. Portable, mixed and unidentified chassis fail the live planning check.
- 48 catalog entries in four categories, six goals, eight built-in review profiles, custom selections and inventory-bound profile imports. Filtering, per-setting sources and prerequisite checks are available in the app. [Catalog](src/catalog.js) · [Sources](src/sources.js)
- Read-only parsing of extracted forms, buffer, EFI and name/value stores, numeric ranges, options, checkboxes, subset of condition references, optional UCS-2 labels and conditional menu candidates. No direct live NVRAM access.
- Manual checklist, configuration snapshots, known-value comparison, post-reboot observation or vendor readback and history export. Profile and snapshot storage is local to the Windows user.
- PresentMon and normalized sensor CSV imports, before/after deltas, single-worker CPU and memory probe and short pattern verification.

## Coverage

These are documentation matches. Board revision, CPU, installed firmware, setup values and physical recovery require validation on each target. No motherboard has passed a physical hardware qualification run.

| Motherboard | Manual pointers | Physical recovery reference |
| --- | --- | --- |
| ASUS ROG STRIX B650E-F GAMING WIFI | EXPO I, Resize BAR | CLRTC and FlashBack, [E23880](https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/ROG_STRIX_B650E-F_GAMING_WIFI/E23880_ROG_STRIX_B650E-F_GAMING_WIFI_UM_V4_WEB.pdf) |
| MSI MAG B550 TOMAHAWK | A-XMP | JBAT1, Flash BIOS, [pp. 25 and 33](https://download.msi.com/archive/mnu_exe/mb/MAGB550TOMAHAWK.pdf) |
| Gigabyte Z690 AORUS ELITE AX | Turbo, Speed Shift, XMP, Above 4G | CLR_CMOS and Q-Flash Plus, [connectors 18 and 21](https://download.gigabyte.com/FileList/Manual/mb_manual_z690-aorus-elite-series_1102_e.pdf) |
| ASRock B650M Pro RS and WiFi | Core Performance Boost, Above 4G, Re-Size BAR | CLRCMOS1 and Flashback, [layout item 17](https://download.asrock.com/Manual/B650M%20Pro%20RS.pdf) |
| ASRock Z790 PG Lightning | Turbo, Speed Shift, XMP, Above 4G, C.A.M | CLRMOS1, [layout item 22](https://download.asrock.com/Manual/Z790%20PG%20Lightning.pdf) |

**Verified automatic modifications — zero.** No exact board and firmware combination with a tested, authorized write and rollback mechanism was available. All live changes are performed by the operator in setup. No firmware change was attempted.

**Manual candidates — nine.** AMD Core Performance Boost, CPPC, CPPC preferred cores, Intel Turbo Boost, Intel Speed Shift, XMP, EXPO, Above 4G Decoding and Resizable BAR. The targets are conditional on exact documentation, current value and prerequisites. The other 39 topics retain the current value. Hidden settings are inspection only. CPPC behavior has implementation references and needs board-specific confirmation. No game improvement was measured.

**Simulated only.** Three fixture identities cover AM4, AM5 and LGA1700, DDR4/DDR5, and NVIDIA, AMD and Intel graphics. Their versions, current values and transactions are synthetic. Rollback restores the latest fixture value. Boot verification on a fixture checks simulated state. It cannot predict real POST success.

## Research findings

- Windows exposes SMBIOS-derived values. Generic board inventory cannot identify every setup control or establish a profile from memory speed. Firmware variables require a name, namespace and privilege. Firmware determines which variables exist. [Microsoft Win32_BaseBoard](https://github.com/MicrosoftDocs/win32/blob/docs/desktop-src/CIMWin32Prov/win32-baseboard.md) · [GetFirmwareEnvironmentVariableW](https://github.com/MicrosoftDocs/sdk-api/blob/docs/sdk-api-src/content/winbase/nf-winbase-getfirmwareenvironmentvariablew.md)
- Manufacturer support varies even within one product line. Dell documents WMI-ACPI requirements and Lenovo specifies supported model generations. Scanner mappings require hardware verification. [Dell](https://www.dell.com/support/kbdoc/en-us/000177240/dell-command-powershell-provider) · [Lenovo](https://docs.lenovocdrt.com/ref/bios/wmi/wmi_guide/) · [HP](https://developers.hp.com/hp-client-management/doc/get-hpbiossettingslist)
- TianoCore defines several different storage types and nested conditions. A suppressed question provides no evidence of write authorization. Direct retrieval from uefi.org returned HTTP 403. The parser was cross-checked against the open EDK II definitions and browser implementation. [IFR structures](https://github.com/tianocore/edk2/blob/master/MdePkg/Include/Uefi/UefiInternalFormRepresentation.h) · [Setup browser](https://github.com/tianocore/edk2/blob/master/MdeModulePkg/Universal/SetupBrowserDxe/IfrParse.c)
- Stock CPU boost depends on available headroom. PBO and Curve Optimizer require separate validation. ASRock lists Auto and Disabled for Core Performance Boost on its AMD platform guide. [AMD Precision Boost 2](https://www.amd.com/en/resources/support-articles/faqs/CPU-PB2.html) · [Intel Turbo Boost](https://www.intel.com/content/www/us/en/gaming/resources/turbo-boost.html) · [ASRock AMD guide](https://download.asrock.com/Manual/Software/AMD%20B650/Software_BIOS%20Setup%20Guide_English.pdf)
- Memory profiles are overclocking and require kit, CPU and board qualification. EXPO targets DDR5 on AM5. [AMD EXPO](https://www.amd.com/en/products/processors/technologies/expo.html) · [Intel XMP](https://www.intel.com/content/www/us/en/gaming/extreme-memory-profile-xmp.html) · [ASUS](https://www.asus.com/support/faq/1042256/)
- ReBAR depends on boot and device compatibility. Both the GPU vendor and independent testing found game-dependent results, including regressions. [Intel](https://www.intel.com/content/www/us/en/support/articles/000090831/graphics.html) · [NVIDIA](https://www.nvidia.com/en-us/geforce/news/geforce-rtx-30-series-resizable-bar-support/) · [TechSpot](https://www.techspot.com/review/2234-nvidia-resizable-bar/)

## Validation and remaining work

| Check | Result |
| --- | --- |
| Node 24 logic tests | 15 passed, zero failed or skipped |
| PowerShell 7.4.13 with mocked CIM calls | HP, Dell, Lenovo and generic ASUS passed |
| Chromium production build | 14 sections rendered. Profile, mismatch, recovery, IFR, measurement and portable-lockout workflows passed |
| Headless Linux Electron 45.8.3 | Source and packaged ASAR launched. Probe completed with zero pattern mismatches |
| Windows x64 cross-build | Installer archive tested. Extracted executable and ASAR matched the build. Uninstaller present. SHA-256 verified |
| Windows 10/11 execution, real CIM providers, physical reboot and gaming | Pending |

Next steps require a Windows test VM, authorized desktop fixtures, representative extracted packages and exact firmware versions. Verify installer and removal, provider-specific schemas, boot detection, recovery and cold-start testing. Expand IFR expressions, SCSU, bitfield storage and vendor coverage. Live sensor and DPC collection currently require external tools. Hardware-specific automated changes require documented operations, independently verified values, dependencies, recovery, privilege separation and post-reboot readback. An operating system cannot roll back a system that fails POST.
