"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Mic, MicOff, Phone, PhoneOff, Video, VideoOff } from "lucide-react";
import { api } from "@/lib/api";
import Avatar from "@/components/posts/Avatar";
import type { Author } from "@/types/post";

type Peer = Author;
type Incoming = { id: string; conversationId: string; caller: Peer; video: boolean; offer: string };
type Phase = "calling" | "incoming" | "connecting" | "active";
type CallState = { id: string | null; peer: Peer; video: boolean; phase: Phase; startedAt: number | null };

type Ctx = { startCall: (conversationId: string, peer: Peer, video: boolean) => void; inCall: boolean };
const CallContext = createContext<Ctx>({ startCall: () => {}, inCall: false });
export const useCall = () => useContext(CallContext);

async function iceServers(): Promise<RTCIceServer[]> {
  try {
    const { data } = await api.get<{ data: RTCIceServer[] }>("/live/ice");
    if (data.data.length) return data.data;
  } catch { /* fall back to public STUN */ }
  return [{ urls: "stun:stun.l.google.com:19302" }];
}

/** Sets the local description and waits for ICE gathering, so one SDP carries every candidate. */
async function gather(pc: RTCPeerConnection, desc: RTCSessionDescriptionInit) {
  await pc.setLocalDescription(desc);
  if (pc.iceGatheringState !== "complete") {
    await new Promise<void>((resolve) => {
      const t = setTimeout(done, 4000);
      function done() { clearTimeout(t); pc.removeEventListener("icegatheringstatechange", on); resolve(); }
      function on() { if (pc.iceGatheringState === "complete") done(); }
      pc.addEventListener("icegatheringstatechange", on);
    });
  }
  return pc.localDescription!.sdp;
}

function errorText(e: unknown) {
  const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message;
  if (msg) return msg;
  if (e instanceof DOMException && e.name === "NotAllowedError") return "Разрешите доступ к камере и микрофону.";
  return "Не удалось позвонить.";
}

function useTimer(startedAt: number | null) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!startedAt) return;
    const update = () => setNow(Date.now());
    const first = setTimeout(update, 0);
    const id = setInterval(update, 1000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, [startedAt]);
  if (!startedAt) return "";
  const s = Math.max(0, Math.floor((now - startedAt) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function CallProvider({ children }: { children: ReactNode }) {
  const [call, setCall] = useState<CallState | null>(null);
  const [incoming, setIncoming] = useState<Incoming | null>(null);
  const [notice, setNotice] = useState("");
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);

  const pcRef = useRef<PeerRefs>({ pc: null, local: null, id: null, poll: null });
  const callRef = useRef<CallState | null>(null);
  useEffect(() => { callRef.current = call; }, [call]);

  const cleanup = useCallback((message = "") => {
    const r = pcRef.current;
    if (r.poll) clearInterval(r.poll);
    r.pc?.close();
    r.local?.getTracks().forEach((t) => t.stop());
    pcRef.current = { pc: null, local: null, id: null, poll: null };
    setCall(null);
    setRemoteStream(null);
    setLocalStream(null);
    setMicOn(true);
    setCamOn(true);
    if (message) {
      setNotice(message);
      setTimeout(() => setNotice(""), 3000);
    }
  }, []);

  const hangUp = useCallback(() => {
    const id = pcRef.current.id;
    if (id) void api.post(`/calls/${id}/end`).catch(() => {});
    cleanup();
  }, [cleanup]);

  const makePeer = useCallback(async (video: boolean) => {
    const local = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: video ? { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" } : false,
    });
    const pc = new RTCPeerConnection({ iceServers: await iceServers() });
    local.getTracks().forEach((t) => pc.addTrack(t, local));
    const remote = new MediaStream();
    pc.ontrack = (e) => {
      e.streams[0]?.getTracks().forEach((t) => { if (!remote.getTracks().includes(t)) remote.addTrack(t); });
      setRemoteStream(new MediaStream(remote.getTracks()));
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected") {
        setCall((c) => (c ? { ...c, phase: "active", startedAt: c.startedAt ?? Date.now() } : c));
      }
      if (pc.connectionState === "failed") hangUp();
    };
    pcRef.current.pc = pc;
    pcRef.current.local = local;
    setLocalStream(local);
    return pc;
  }, [hangUp]);

  /** Both sides poll the server for the call state. */
  const watch = useCallback((id: string, isCaller: boolean) => {
    let answered = false;
    pcRef.current.poll = setInterval(async () => {
      try {
        const { data } = await api.get<{ data: { status: string; answer: string | null } }>(`/calls/${id}`);
        if (data.data.status === "ended") {
          const c = callRef.current;
          cleanup(c?.phase === "calling" ? "Нет ответа" : "Звонок завершён");
          return;
        }
        if (isCaller && data.data.answer && !answered && pcRef.current.pc) {
          answered = true;
          setCall((c) => (c ? { ...c, phase: "connecting" } : c));
          await pcRef.current.pc.setRemoteDescription({ type: "answer", sdp: data.data.answer });
        }
      } catch (e) {
        if ((e as { response?: { status?: number } })?.response?.status === 404) cleanup("Звонок завершён");
      }
    }, 1200);
  }, [cleanup]);

  const startCall = useCallback(async (conversationId: string, peer: Peer, video: boolean) => {
    if (pcRef.current.pc || callRef.current) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === "undefined") {
      setNotice("Браузер не поддерживает звонки.");
      return;
    }
    setCamOn(video);
    setCall({ id: null, peer, video, phase: "calling", startedAt: null });
    try {
      const pc = await makePeer(video);
      const sdp = await gather(pc, await pc.createOffer());
      const { data } = await api.post<{ data: { id: string } }>("/calls", { conversationId, video, sdp });
      if (pcRef.current.pc !== pc) {
        // hung up while the call was being set up
        void api.post(`/calls/${data.data.id}/end`).catch(() => {});
        return;
      }
      pcRef.current.id = data.data.id;
      setCall((c) => (c ? { ...c, id: data.data.id } : c));
      watch(data.data.id, true);
    } catch (e) {
      cleanup(errorText(e));
    }
  }, [makePeer, watch, cleanup]);

  const accept = useCallback(async () => {
    const inc = incoming;
    if (!inc) return;
    setIncoming(null);
    setCamOn(inc.video);
    setCall({ id: inc.id, peer: inc.caller, video: inc.video, phase: "connecting", startedAt: null });
    pcRef.current.id = inc.id;
    try {
      const pc = await makePeer(inc.video);
      await pc.setRemoteDescription({ type: "offer", sdp: inc.offer });
      const sdp = await gather(pc, await pc.createAnswer());
      await api.post(`/calls/${inc.id}/answer`, { sdp });
      watch(inc.id, false);
    } catch (e) {
      void api.post(`/calls/${inc.id}/end`).catch(() => {});
      cleanup(errorText(e));
    }
  }, [incoming, makePeer, watch, cleanup]);

  const decline = useCallback(() => {
    if (incoming) void api.post(`/calls/${incoming.id}/end`).catch(() => {});
    setIncoming(null);
  }, [incoming]);

  // If the two browsers can't reach each other (different networks without TURN), don't hang forever
  useEffect(() => {
    if (call?.phase !== "connecting") return;
    const t = setTimeout(() => {
      const id = pcRef.current.id;
      if (id) void api.post(`/calls/${id}/end`).catch(() => {});
      cleanup("Не удалось соединиться. Проверьте интернет.");
    }, 25_000);
    return () => clearTimeout(t);
  }, [call?.phase, cleanup]);

  // Poll for incoming calls while idle
  useEffect(() => {
    if (call) return;
    let stop = false;
    const check = async () => {
      try {
        const { data } = await api.get<{ data: Incoming | null }>("/calls/incoming");
        if (!stop) setIncoming(data.data);
      } catch { /* ignore */ }
    };
    void check();
    const id = setInterval(check, 2500);
    return () => { stop = true; clearInterval(id); };
  }, [call]);

  // Ringtone (generated, no file needed)
  useEffect(() => {
    const ringing = Boolean(incoming) || call?.phase === "calling";
    if (!ringing) return;
    let ctx: AudioContext | null = null;
    try { ctx = new AudioContext(); } catch { return; }
    const beep = () => {
      if (!ctx) return;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = incoming ? 520 : 440;
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.9);
      o.connect(g).connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + 1);
    };
    beep();
    const id = setInterval(beep, 2500);
    return () => { clearInterval(id); void ctx?.close(); };
  }, [incoming, call?.phase]);

  // Hang up when the tab closes
  useEffect(() => {
    const onUnload = () => {
      const id = pcRef.current.id;
      if (id) navigator.sendBeacon?.(`${api.defaults.baseURL}/calls/${id}/end`);
    };
    window.addEventListener("pagehide", onUnload);
    return () => window.removeEventListener("pagehide", onUnload);
  }, []);

  const toggleMic = () => {
    const on = !micOn;
    pcRef.current.local?.getAudioTracks().forEach((t) => (t.enabled = on));
    setMicOn(on);
  };
  const toggleCam = () => {
    const on = !camOn;
    pcRef.current.local?.getVideoTracks().forEach((t) => (t.enabled = on));
    setCamOn(on);
  };

  return (
    <CallContext.Provider value={{ startCall: (c, p, v) => void startCall(c, p, v), inCall: Boolean(call) }}>
      {children}
      {incoming && !call && <IncomingCall call={incoming} onAccept={() => void accept()} onDecline={decline} />}
      {call && (
        <CallScreen
          call={call}
          local={localStream}
          remote={remoteStream}
          micOn={micOn}
          camOn={camOn}
          onMic={toggleMic}
          onCam={toggleCam}
          onEnd={hangUp}
        />
      )}
      {notice && (
        <div role="status" className="fixed bottom-6 left-1/2 z-[300] -translate-x-1/2 rounded-full bg-[#262626] px-5 py-3 text-sm font-semibold text-white shadow-xl">
          {notice}
        </div>
      )}
    </CallContext.Provider>
  );
}

type PeerRefs = { pc: RTCPeerConnection | null; local: MediaStream | null; id: string | null; poll: ReturnType<typeof setInterval> | null };

function BigAvatar({ peer, size = 96 }: { peer: Peer; size?: number }) {
  return (
    <span className="block overflow-hidden rounded-full [&>*]:!size-full [&>*]:text-4xl" style={{ width: size, height: size }}>
      <Avatar author={peer} />
    </span>
  );
}

function IncomingCall({ call, onAccept, onDecline }: { call: Incoming; onAccept: () => void; onDecline: () => void }) {
  return (
    <div className="fixed inset-x-3 top-3 z-[300] mx-auto max-w-sm rounded-3xl bg-[#262626]/95 p-4 text-white shadow-2xl backdrop-blur md:top-6">
      <div className="flex items-center gap-3">
        <BigAvatar peer={call.caller} size={52} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{call.caller.fullName || call.caller.username}</p>
          <p className="text-sm text-[#a8a8a8]">{call.video ? "Входящий видеозвонок…" : "Входящий аудиозвонок…"}</p>
        </div>
        <button onClick={onDecline} aria-label="Отклонить" className="grid size-12 place-items-center rounded-full bg-[#ed4956] hover:brightness-110">
          <PhoneOff size={22} />
        </button>
        <button onClick={onAccept} aria-label="Принять" className="grid size-12 place-items-center rounded-full bg-[#2fbf71] hover:brightness-110 animate-pulse">
          {call.video ? <Video size={22} /> : <Phone size={22} />}
        </button>
      </div>
    </div>
  );
}

function CallScreen(props: {
  call: CallState; local: MediaStream | null; remote: MediaStream | null;
  micOn: boolean; camOn: boolean; onMic: () => void; onCam: () => void; onEnd: () => void;
}) {
  const { call, local, remote, micOn, camOn } = props;
  const remoteVideo = useRef<HTMLVideoElement>(null);
  const remoteAudio = useRef<HTMLAudioElement>(null);
  const localVideo = useRef<HTMLVideoElement>(null);
  const timer = useTimer(call.startedAt);
  const hasRemoteVideo = Boolean(remote?.getVideoTracks().length) && call.video;

  useEffect(() => {
    if (remoteVideo.current) remoteVideo.current.srcObject = remote;
    if (remoteAudio.current) { remoteAudio.current.srcObject = remote; void remoteAudio.current.play().catch(() => {}); }
  }, [remote, hasRemoteVideo]);
  useEffect(() => { if (localVideo.current) localVideo.current.srcObject = local; }, [local, camOn]);

  const status =
    call.phase === "calling" ? "Вызов…" :
    call.phase === "connecting" ? "Соединение…" :
    timer;

  return (
    <div className="fixed inset-0 z-[250] flex flex-col bg-[#0b0c10] text-white">
      {/* Remote side */}
      {hasRemoteVideo ? (
        <video ref={remoteVideo} autoPlay playsInline className="absolute inset-0 size-full object-cover" />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-b from-[#2b2f45] via-[#16171f] to-black" />
      )}
      <audio ref={remoteAudio} autoPlay hidden />

      <div className="relative z-10 flex flex-col items-center pt-16 text-center">
        {!hasRemoteVideo && <BigAvatar peer={call.peer} size={120} />}
        <p className={`text-2xl font-semibold drop-shadow ${hasRemoteVideo ? "" : "mt-5"}`}>{call.peer.fullName || call.peer.username}</p>
        <p className="mt-1 text-sm text-white/80 drop-shadow">{status}</p>
      </div>

      {/* Own camera, picture-in-picture */}
      {call.video && (
        <div className="absolute top-4 right-4 z-20 h-44 w-28 overflow-hidden rounded-2xl border border-white/20 bg-[#262626] shadow-xl md:h-56 md:w-36">
          {camOn ? (
            <video ref={localVideo} autoPlay playsInline muted className="size-full -scale-x-100 object-cover" />
          ) : (
            <div className="grid size-full place-items-center text-white/60"><VideoOff size={28} /></div>
          )}
        </div>
      )}

      {/* Controls */}
      <div className="relative z-10 mt-auto flex items-center justify-center gap-5 pb-[max(2.5rem,env(safe-area-inset-bottom))]">
        <button onClick={props.onMic} aria-label={micOn ? "Выключить микрофон" : "Включить микрофон"}
          className={`grid size-14 place-items-center rounded-full ${micOn ? "bg-white/15 hover:bg-white/25" : "bg-white text-black"}`}>
          {micOn ? <Mic size={24} /> : <MicOff size={24} />}
        </button>
        {call.video && (
          <button onClick={props.onCam} aria-label={camOn ? "Выключить камеру" : "Включить камеру"}
            className={`grid size-14 place-items-center rounded-full ${camOn ? "bg-white/15 hover:bg-white/25" : "bg-white text-black"}`}>
            {camOn ? <Video size={24} /> : <VideoOff size={24} />}
          </button>
        )}
        <button onClick={props.onEnd} aria-label="Завершить" className="grid size-16 place-items-center rounded-full bg-[#ed4956] hover:brightness-110">
          <PhoneOff size={28} />
        </button>
      </div>
    </div>
  );
}
