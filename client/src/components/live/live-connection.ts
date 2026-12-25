import { api } from "@/lib/api"

export async function getLiveIceServers(signal: AbortSignal) {
  const { data } = await api.get<{ data: RTCIceServer[] }>("/live/ice", { signal })
  return data.data
}

export async function gatherDescription(peer: RTCPeerConnection, description: RTCSessionDescriptionInit) {
  await peer.setLocalDescription(description)
  if (peer.iceGatheringState !== "complete") {
    await new Promise<void>((resolve) => {
      const finish = () => {
        clearTimeout(timer)
        peer.removeEventListener("icegatheringstatechange", onChange)
        resolve()
      }
      const onChange = () => {
        if (peer.iceGatheringState === "complete") finish()
      }
      const timer = setTimeout(finish, 5_000)
      peer.addEventListener("icegatheringstatechange", onChange)
      onChange()
    })
  }
  const sdp = peer.localDescription?.sdp
  if (!sdp) throw new Error("Missing session description")
  return sdp
}

export function releaseCamera(stream: MediaStream) {
  stream.getTracks().forEach((track) => track.stop())
}
