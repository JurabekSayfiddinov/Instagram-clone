const encoder = new TextEncoder()

function chunk(type: string, data: Uint8Array) {
  const bytes = new Uint8Array(data.length + 12)
  const view = new DataView(bytes.buffer)
  view.setUint32(0, data.length)
  bytes.set(encoder.encode(type), 4)
  bytes.set(data, 8)

  let crc = -1
  for (const byte of bytes.subarray(4, bytes.length - 4)) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0)
  }
  view.setUint32(bytes.length - 4, ~crc)
  return bytes
}

async function readFrame(canvas: HTMLCanvasElement) {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"))
  if (!blob) throw new Error("Не удалось снять кадр.")
  const bytes = new Uint8Array(await blob.arrayBuffer())
  const view = new DataView(bytes.buffer)
  const pixels: Uint8Array<ArrayBuffer>[] = []
  let header: Uint8Array<ArrayBuffer> | undefined
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const length = view.getUint32(offset)
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8))
    const data = bytes.slice(offset + 8, offset + 8 + length)
    if (type === "IHDR") header = data
    if (type === "IDAT") pixels.push(data)
    offset += length + 12
  }
  if (!header || !pixels.length) throw new Error("Не удалось обработать кадр.")
  return { header, pixels }
}

export async function recordBoomerang(video: HTMLVideoElement, filter: string, mirrored: boolean, signal: AbortSignal) {
  const scale = Math.min(1, 300 / Math.max(video.videoWidth, video.videoHeight))
  const width = Math.max(1, Math.round(video.videoWidth * scale))
  const height = Math.max(1, Math.round(video.videoHeight * scale))
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const painter = canvas.getContext("2d", { alpha: false })!
  painter.filter = filter
  if (mirrored) {
    painter.translate(width, 0)
    painter.scale(-1, 1)
  }
  const frames = []
  for (let index = 0; index < 8; index++) {
    signal.throwIfAborted()
    painter.drawImage(video, 0, 0, width, height)
    frames.push(await readFrame(canvas))
    await new Promise<void>((resolve) => setTimeout(resolve, 90))
  }
  signal.throwIfAborted()

  const animation = [...frames, ...frames.slice(1, -1).reverse()]
  const control = new Uint8Array(8)
  new DataView(control.buffer).setUint32(0, animation.length)
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", frames[0].header), chunk("acTL", control)]
  let sequence = 0
  animation.forEach((frame, index) => {
    const frameControl = new Uint8Array(26)
    const view = new DataView(frameControl.buffer)
    view.setUint32(0, sequence++)
    view.setUint32(4, width)
    view.setUint32(8, height)
    view.setUint16(20, 9)
    view.setUint16(22, 100)
    parts.push(chunk("fcTL", frameControl))
    for (const pixels of frame.pixels) {
      if (index === 0) {
        parts.push(chunk("IDAT", pixels))
      } else {
        const data = new Uint8Array(pixels.length + 4)
        new DataView(data.buffer).setUint32(0, sequence++)
        data.set(pixels, 4)
        parts.push(chunk("fdAT", data))
      }
    }
  })
  parts.push(chunk("IEND", new Uint8Array()))
  return new File(parts, "boomerang.png", { type: "image/png" })
}
