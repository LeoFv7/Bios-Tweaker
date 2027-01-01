function requireBlock(ok) {
  if (!ok) throw Error('Malformed or unsupported HII strings. Use a single UCS-2 language package.')
}
export function parseStrings(bytes) {
  requireBlock(bytes instanceof Uint8Array && bytes.length >= 49 && bytes.length <= 4194304)
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const header = view.getUint32(4, true)
  const languageEnd = bytes.indexOf(0, 46)
  requireBlock(
    bytes[3] === 4 &&
      (view.getUint32(0, true) & 0xffffff) === bytes.length &&
      languageEnd > 46 &&
      languageEnd < header,
  )
  const language = new TextDecoder().decode(bytes.subarray(46, languageEnd))
  const decoder = new TextDecoder('utf-16le')
  const strings = []
  let pos = view.getUint32(8, true),
    id = 1
  requireBlock(pos >= header)
  function read(width) {
    requireBlock(pos + width <= bytes.length)
    const value = view['getUint' + width * 8](pos, true)
    pos += width
    return value
  }
  while (pos < bytes.length) {
    const op = read(1)
    if (op === 0) {
      requireBlock(pos === bytes.length)
      return { language, strings }
    }
    if (op >= 0x14 && op <= 0x17) {
      if (op & 1) read(1) // optional font identifier
      const count = op >= 0x16 ? read(2) : 1
      for (let i = 0; i < count; i++) {
        const start = pos
        while (read(2) !== 0) requireBlock(pos - start <= 16384)
        strings[id++] = decoder.decode(bytes.subarray(start, pos - 2))
      }
    } else if (op === 0x20) {
      const source = read(2)
      requireBlock(strings[source] !== undefined)
      strings[id++] = strings[source]
    } else if (op === 0x21 || op === 0x22) {
      id += read(op === 0x21 ? 2 : 1)
    } else if (op >= 0x30 && op <= 0x32) {
      const width = 1 << (op - 0x30)
      read(1)
      const length = read(width)
      requireBlock(length >= width + 2)
      pos += length - width - 2
    } else requireBlock(false)
    requireBlock(id <= 65536)
  }
  requireBlock(false)
}
