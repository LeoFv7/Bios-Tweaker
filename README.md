# BIOS Tweaker

Windows x64 desktop firmware inventory, manual tuning plans and local measurements. The app runs as the current user. It has **no live firmware writer**. Changes, reboot and rollback in the simulator affect local fixture data only. The development laptop can be used with the simulator.

## Install and run

Run `release/BIOS-Tweaker-Setup.exe` on Windows x64, then launch **BIOS Tweaker** from Start. The installer is unsigned. It installs per user under `%LOCALAPPDATA%\Programs\BIOS Tweaker`. Close the app before updating or uninstalling via Windows Installed apps. Uninstall preserves per-user records. Verify the download against the adjacent SHA-256 file.

On Windows, the app requests a read-only CIM inventory through Windows PowerShell. On Linux and in a development browser it opens a synthetic AM5 configuration. The header selects AM5, AM4 or Intel LGA1700 fixtures. On portable or uncertain chassis the live view is limited to inspection.

## Review a setting

1. Open Hardware Detection. Cross-check the physical board label, revision, firmware version, CPU stepping, DIMMs and GPU. Unknown or placeholder fields can prevent planning. Chipset and socket may come from a matching model guide. Confirm them in the manual.
2. Select a Gaming Profile. This changes review priorities. Customize and export a profile to share the selection with a matching installation. Only setting IDs, name, catalog version and inventory identity are accepted. Raw firmware values are rejected.
3. Read the relevant optimization details. A listed target is conditional. The access label identifies unknown, unsupported, read-only, manual or simulated settings. No real target is marked automatically writable. Low, medium and high are engineering screening categories for scheduling policy, boot or thermal impact, and overclocking or serious instability. They provide no probability estimate.
4. On an identified desktop, record the current setup value and exact manual reference. Use the displayed spelling, such as `Disabled`. Confirm the target and all prerequisites on that specific release. Save the observation and confirm a manual plan. Vendor readings take precedence. Unknown dependencies block plans. A missing vendor reading must be inspected in setup.
5. Export the checklist and baseline before rebooting. Record the board recovery procedure and have disk recovery keys available. Make one documented change in firmware setup. Restart Windows and reopen Backup & Recovery. Check the independent vendor reading or record the value inspected in setup. Check the journal and compare with the saved snapshot. Earlier observations expire on a new boot. A different firmware or hardware identity has separate records.
6. Compare measurements under the same workload. Return to the original documented value in setup if unstable. A snapshot contains inventory and known settings. It cannot restore firmware, replace vendor backups or recover a failed POST. If the board cannot POST, consult its specific Clear CMOS procedure and any documented physical recovery option. Check the exact board suffix and revision first.

On a fixture, try **CPPC → Simulate change → Simulate reboot & verify**, then inspect the difference and roll it back. The emulator applies a target only after confirmation, snapshots the old state, and blocks a second pending transaction.

## Offline firmware inspection

Use Hidden Settings to open a single extracted HII forms package or raw IFR stream of up to 4 MiB. Use an authorized export for the firmware under inspection. Optionally load its matching uncompressed UCS-2 HII strings package. Forms, variable stores, question IDs, GUIDs, raw store information, ranges, options and suppression conditions are decoded locally. Conditional-only filtering finds visibility candidates. A raw store field can mean a name reference or offset. Unknown opcodes, bit-field layouts, vendor extensions, SCSU and arbitrary expressions limit interpretation. String packages are paired by the operator. The app never maps IFR to live writes.

## Measurements

Use a repeatable game sequence. Keep OS, drivers, power policy, resolution, graphics, warm-up and capture duration fixed. Repeat runs, watch temperatures and compare variability. Export data before replacing either slot.

- Import a comma-delimited PresentMon CSV for one application, process and swap chain, using `MsBetweenPresents` or `FrameTime` in ms. The first measures present cadence. Average FPS is 1000 divided by the mean interval. Lows use 1000 divided by the mean of the slowest ceiling of N × 0.01 or N × 0.001 samples. Minimum sample counts are 100 and 1,000. The app reports population standard deviation and nearest-rank P99 in ms. Frame generation, dropped frames and different presentation modes can affect comparisons. [PresentMon CSV documentation](https://github.com/GameTechDev/PresentMon/blob/main/README-ConsoleApplication.md)
- Use Windows Performance Analyzer and a trusted hardware monitor for external data. Normalize samples to the supported header names `DpcDurationUs,DpcLatencyUs,CpuTemperatureC,GpuTemperatureC,CpuPackageW,GpuPowerW`. Each column is optional. Keep measured execution duration and measured latency distinct. Values are peak samples. The app imports these readings. [Windows Performance Analyzer](https://learn.microsoft.com/en-us/windows-hardware/test/wpt/windows-performance-analyzer)
- Run the local probe for a short, single-worker CPU and memory comparison on the computer running the app, including when a fixture is selected. It measures pattern write/check throughput, 64 MiB copies, randomized dependent loads over 64 MiB and alternating pattern errors. Cache and JavaScript runtime effects apply. For stability, use extended memory testing, repeat cold boots and resume, exercise games under sustained load and review WHEA errors. [Memtest86+](https://github.com/memtest86plus/memtest86plus)

## Development

Use Node 24, npm, Git and curl. From the checkout run the following commands.

```sh
npm ci
npm test
npm run build
npm start
```

- `npm run dev` launches the browser simulator. `npm run test:ui` builds and runs the browser workflows. Set `CHROMIUM_PATH` to your Chromium executable if different from `/usr/bin/chromium`.
- `npm run test:desktop` smoke-tests headless Linux Electron. Set `ELECTRON_OVERRIDE_DIST_PATH` to an extracted Linux Electron 45.8.3 directory if using a preinstalled runtime. Run `pwsh -NoProfile -File tests/scan.ps1` for the mocked vendor scanner.
- `npm run dist` builds an x64 Windows installer and SHA-256 file in `release/`. The build verifies Electron against its npm package checksum and the NSIS release against the electron-builder digest, bundles local code in ASAR, adjusts application resources and disables Node and inspector entry points in the packaged executable. The bundled third-party licenses are in the install directory. Lucide supplies the application icon. See the lockfile for dependency versions.

## Architecture

The sandboxed React renderer runs on an internal application origin. A context-isolated preload exposes only the OS flag, read-only inventory and a constrained JSON save dialog. Electron checks the calling frame and serves local assets. The scanner runs a fixed PowerShell script without interpolation or elevation. It selects recognized Dell, HP or Lenovo enumeration fields when available. Generic SMBIOS information alone cannot establish current BIOS menu values.

The catalog, source register, model guides, hardware adapters and recommendation engine live in `src/`. State is scoped by reported hardware and firmware in local storage, including up to 15 recent snapshots and 300 journal records. Anyone with access to the user profile could alter those records. Profile and snapshot exports include hardware information. Treat exported data accordingly. The app works offline after installation.

See [development progress](PROGRESS.md) for source coverage, validation and limitations.
