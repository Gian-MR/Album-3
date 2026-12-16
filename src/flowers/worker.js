import { generate } from './generator'
self.onmessage = ({ data }) => {
  const buffers = generate(data)
  self.postMessage(
    { key: data, buffers },
    buffers.map((buffer) => buffer.buffer),
  )
}
