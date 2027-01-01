const hex = (n) => n.toString(16).padStart(2, '0')
function guid(bytes) {
  return [
    [3, 2, 1, 0],
    [5, 4],
    [7, 6],
    [8, 9],
    [10, 11, 12, 13, 14, 15],
  ]
    .map((group) => group.map((i) => hex(bytes[i])).join(''))
    .join('-')
}
const guards = { 10: 'Suppress if', 25: 'Gray out if', 30: 'Disable if' }
const kinds = { 5: 'One of', 6: 'Checkbox', 7: 'Numeric', 28: 'String', 35: 'Ordered list' }
function validate(ok) {
  if (!ok)
    throw Error(
      'Malformed or unsupported IFR. Select one extracted forms package or a raw opcode stream.',
    )
}
function number(bytes, width, signed = false) {
  validate(bytes.length >= width)
  let value = 0n
  for (let i = width - 1; i >= 0; i--) value = value * 256n + BigInt(bytes[i])
  return (signed ? BigInt.asIntN(width * 8, value) : value).toString()
}
export function parseIFR(bytes) {
  validate(bytes instanceof Uint8Array && bytes.length >= 4 && bytes.length <= 4194304)
  const length = bytes[0] + 256 * bytes[1] + 65536 * bytes[2]
  const stack = [],
    stores = [],
    forms = [],
    questions = []
  let pos = bytes[3] === 2 && length === bytes.length ? 4 : 0
  let count = 0,
    unknown = 0
  while (pos < bytes.length) {
    validate(++count <= 100000)
    const op = bytes[pos],
      size = bytes[pos + 1] & 127,
      scope = Boolean(bytes[pos + 1] & 128)
    validate(size >= 2 && pos + size <= bytes.length && op !== 0)
    const b = bytes.subarray(pos, pos + size)
    const u16 = (i) => {
      validate(i + 2 <= size)
      return b[i] + 256 * b[i + 1]
    }
    const parent = stack.at(-1) || {}
    const frame = { ...parent }
    const formset = parent.formset || 'Raw'
    const conditions = stack.filter((f) => f.guard).map((f) => f.guard)
    delete frame.guard
    if (op === 0x29) {
      validate(!scope && size === 2 && stack.length)
      stack.pop()
    } else if (op === 14) {
      validate(size >= 22 && scope && !stack.length)
      frame.formset = guid(b.subarray(2))
    } else if (op === 1 || op === 0x5d) {
      validate(scope && size >= (op === 1 ? 6 : 4))
      frame.form = u16(2)
      forms.push({ formset, id: frame.form, title: op === 1 ? u16(4) : null, conditions })
    } else if ([36, 37, 38].includes(op)) {
      const nameAt = op === 36 ? 22 : 26
      validate(size >= (op === 37 ? 20 : op === 38 ? 24 : 23))
      const terminator = b.indexOf(0, nameAt)
      if (op === 36 || (op === 38 && size > 26)) validate(terminator >= nameAt)
      stores.push({
        formset,
        id: u16(op === 36 ? 18 : 2),
        guid: guid(b.subarray(op === 36 ? 2 : 4)),
        kind: op === 36 ? 'Buffer' : op === 38 ? 'EFI variable' : 'Name/value',
        size: op === 37 || (op === 38 && size < 26) ? null : u16(nameAt - 2),
        name:
          op === 37 || size <= nameAt ? '' : new TextDecoder().decode(b.subarray(nameAt, terminator)),
      })
    } else if (guards[op]) {
      validate(scope)
      frame.guard = { label: guards[op], terms: [] }
    } else if (kinds[op]) {
      validate(size >= 14)
      const q = {
        formset,
        form: parent.form,
        id: u16(6),
        prompt: u16(2),
        kind: kinds[op],
        store: u16(8),
        info: u16(10),
        readOnly: Boolean(b[12] & 1),
        reset: Boolean(b[12] & 16),
        conditions,
        options: [],
      }
      if ([5, 7].includes(op)) {
        const width = 1 << (b[13] & 3),
          signed = (b[13] & 48) === 0
        const n = (i) => number(b.subarray(14 + width * i), width, signed && i < 2)
        q.range = n(0) + ' … ' + n(1) + ' / step ' + n(2)
      }
      if (op === 6) q.range = 'Off / On'
      if (op === 28) {
        validate(size >= 16)
        q.range = b[13] + ' … ' + b[14] + ' characters'
      }
      if (op === 35) q.range = 'Up to ' + b[13] + ' items'
      frame.question = q
      questions.push(q)
    } else if (op === 9 && parent.question) {
      validate(size >= 6)
      const type = b[5],
        width = [1, 2, 4, 8, 1, undefined, undefined, 2][type]
      parent.question.options.push({
        text: u16(2),
        value: width ? number(b.subarray(6), width) : 'Type ' + type,
        conditions,
      })
    } else if (conditions.length && [18, 19, 20, 64, 70, 71].includes(op)) {
      const term =
        op === 18
          ? 'Q' + u16(2) + ' = ' + u16(4)
          : op === 19
            ? 'Q' + u16(2) + ' = Q' + u16(4)
            : op === 20
              ? 'Q' + u16(2) + ' in list'
              : op === 64
                ? 'Q' + u16(2)
                : op === 70
                  ? 'True'
                  : 'False'
      conditions.at(-1).terms.push(term)
    } else unknown++
    if (scope) stack.push(frame)
    validate(stack.length <= 64 && questions.length + forms.length + stores.length <= 12000)
    pos += size
  }
  validate(!stack.length && questions.length + forms.length + stores.length)
  return { stores, forms, questions, unknown }
}

// Synthetic HII opcodes for the explorer, with a conditional checkbox and a bounded numeric question.
export const example = Uint8Array.from([
  36,
  28,
  ...Array(16).fill(0),
  1,
  0,
  8,
  0,
  83,
  101,
  116,
  117,
  112,
  0,
  1,
  134,
  1,
  0,
  10,
  0,
  7,
  17,
  11,
  0,
  0,
  0,
  1,
  0,
  1,
  0,
  0,
  0,
  16,
  16,
  0,
  8,
  1,
  10,
  130,
  18,
  6,
  1,
  0,
  0,
  0,
  6,
  14,
  12,
  0,
  0,
  0,
  2,
  0,
  1,
  0,
  1,
  0,
  1,
  0,
  41,
  2,
  41,
  2,
])
