import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { resolve, join } from 'node:path'
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { createPackage } from '@electron/asar'
import { FuseV1Options as Fuse, FuseVersion, flipFuses } from '@electron/fuses'
import { Data, Resource, NtExecutable, NtExecutableResource } from 'resedit'
import seven from '7zip-bin'
import pkg from '../package.json' with { type: 'json' }
import checksums from '../node_modules/electron/checksums.json' with { type: 'json' }

const isWindows = process.platform === 'win32'
const runtime = pkg.devDependencies.electron
const archive = 'electron-v' + runtime + '-win32-x64.zip'
const cache = resolve('.cache')
const staging = join(cache, 'staging')
const windows = join(staging, 'windows')
const nsis = join(staging, 'nsis')
const app = join(staging, 'app')
const name = 'BIOS-Tweaker-Setup.exe'
const hash = (file, algorithm = 'sha256', encoding = 'hex') =>
  createHash(algorithm).update(readFileSync(file)).digest(encoding)
function unpack(url, file, checksum, dir, algo, encoding) {
  const path = join(cache, file)
  if (!existsSync(path) || hash(path, algo, encoding) !== checksum) {
    execFileSync(isWindows ? 'curl.exe' : 'curl', [
      '-fSL',
      '--retry',
      '2',
      '--proto',
      '=https',
      '-o',
      path + '.partial',
      url,
    ])
    if (hash(path + '.partial', algo, encoding) !== checksum)
      throw Error('Checksum mismatch for ' + file)
    renameSync(path + '.partial', path)
  }
  execFileSync(seven.path7za, ['x', path, '-o' + dir, '-y'])
}

rmSync(staging, { force: true, recursive: true })
mkdirSync(app, { recursive: true })
mkdirSync('release', { recursive: true })
if (!isWindows) chmodSync(seven.path7za, 0o755)
unpack(
  'https://github.com/electron/electron/releases/download/v' + runtime + '/' + archive,
  'electron-' + runtime + '.zip',
  checksums[archive],
  windows,
)
// NSIS 3.0.4.1 digest published by app-builder-lib 25.1.8 (targets/nsis/nsisUtil).
unpack(
  'https://github.com/electron-userland/electron-builder-binaries/releases/download/nsis-3.0.4.1/nsis-3.0.4.1.7z',
  'nsis.7z',
  'VKMiizYdmNdJOWpRGz4trl4lD++BvYP2irAXpMilheUP0pc93iKlWAoP843Vlraj8YG19CVn0j+dCo/hURz9+Q==',
  nsis,
  'sha512',
  'base64',
)
for (const path of ['desktop', 'dist', 'package.json'])
  cpSync(path, join(app, path), { recursive: true })
cpSync('dist/licenses.md', join(windows, 'ThirdParty.md'))
cpSync('node_modules/papaparse/LICENSE', join(windows, 'PapaParse-LICENSE.txt'))
rmSync(join(windows, 'resources/default_app.asar'), { force: true })
await createPackage(app, join(windows, 'resources/app.asar'))

const output = join(windows, 'BIOS-Tweaker.exe')
const base = join(windows, 'electron.exe')
const exe = NtExecutable.from(readFileSync(base), { ignoreCert: true })
const res = NtExecutableResource.from(exe)
const icon = Data.IconFile.from(readFileSync('scripts/app.ico'))
const group = Resource.IconGroupEntry.fromEntries(res.entries)[0]
Resource.IconGroupEntry.replaceIconsForResource(
  res.entries,
  group.id,
  group.lang,
  icon.icons.map((item) => item.data),
)
const version = Resource.VersionInfo.fromEntries(res.entries)[0]
version.setFileVersion(pkg.version, 1033)
version.setProductVersion(pkg.version, 1033)
version.setStringValues(
  { lang: 1033, codepage: 1200 },
  {
    ProductName: pkg.productName,
    FileDescription: pkg.description,
    CompanyName: pkg.productName,
    InternalName: pkg.name,
    OriginalFilename: 'BIOS-Tweaker.exe',
  },
)
version.outputToResourceEntries(res.entries)
res.outputResource(exe)
writeFileSync(output, Buffer.from(exe.generate()))
rmSync(base)
await flipFuses(output, {
  version: FuseVersion.V1,
  [Fuse.RunAsNode]: false,
  [Fuse.EnableNodeOptionsEnvironmentVariable]: false,
  [Fuse.EnableNodeCliInspectArguments]: false,
  [Fuse.OnlyLoadAppFromAsar]: true,
  [Fuse.GrantFileProtocolExtraPrivileges]: false,
})

// Delete only files in this build's manifest. Leave any user-created files intact.
const manifest = []
function listFiles(dir = '') {
  for (const d of readdirSync(join(windows, dir), { withFileTypes: true })) {
    const path = join(dir, d.name)
    if (d.isDirectory()) listFiles(path)
    manifest.push(
      (d.isDirectory() ? 'RMDir' : 'Delete') + ' "$INSTDIR\\' + path.replaceAll('/', '\\') + '"',
    )
  }
}
listFiles()
writeFileSync(join(staging, 'remove.nsh'), manifest.join('\n'))
const compiler = join(
  nsis,
  isWindows ? 'Bin/makensis.exe' : process.platform === 'darwin' ? 'mac/makensis' : 'linux/makensis',
)
if (!isWindows) chmodSync(compiler, 0o755)
const flag = isWindows ? '/' : '-'
execFileSync(compiler, [flag + 'V2', flag + 'DAPPVERSION=' + pkg.version, 'scripts/installer.nsi'], {
  env: { ...process.env, NSISDIR: nsis },
  stdio: 'inherit',
})
const digest = hash(join('release', name)) + '  ' + name + '\n'
writeFileSync(join('release', name + '.sha256'), digest)
console.log(digest)
