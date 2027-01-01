import { probe } from './probe.js'
import { parseCapture } from './bench.js'
self.onmessage = ({ data }) => {
  try {
    self.postMessage(data.file ? parseCapture(data.file) : probe())
  } catch (e) {
    self.postMessage({ error: e.message })
  }
}
