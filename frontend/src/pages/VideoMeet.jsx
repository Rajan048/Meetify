import React, { useCallback, useContext, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import io from "socket.io-client";
import {
  getGuestSession,
  setGuestSession,
  clearGuestSession,
  joinMeetingAsGuest,
  isGuestSessionValid,
  getMeetingInvitationUrl,
} from "../utils/guestMeeting";
import { Button, TextField } from "@mui/material";
import MicIcon from "@mui/icons-material/Mic";
import MicOffIcon from "@mui/icons-material/MicOff";
import VideocamIcon from "@mui/icons-material/Videocam";
import VideocamOffIcon from "@mui/icons-material/VideocamOff";
import styles from "../styles/videoComponent.module.css";
import MeetingHeader from "../components/meeting/MeetingHeader";
import MeetingToolbar from "../components/meeting/MeetingToolbar";
import ParticipantsPanel from "../components/meeting/ParticipantsPanel";
import ChatPanel from "../components/meeting/ChatPanel";
import VideoTile from "../components/meeting/VideoTile";
import { useAudioActivity } from "../components/meeting/useAudioActivity";
import { streamHasEnabledAudio } from "../components/meeting/meetingUtils";
import server from '../environment';
import { AuthContext } from "../contexts/AuthContext";

const server_url = server;

// STUN-only ICE configuration (existing setup; no relay infrastructure).
const peerConfigConnections = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
  bundlePolicy: "max-bundle",
  rtcpMuxPolicy: "require",
};

const MAX_ICE_RESTART_ATTEMPTS = 2;
const ICE_CONNECT_TIMEOUT_MS = 20000;
const ICE_DISCONNECT_GRACE_MS = 5000;

export default function VideoMeetComponent({ roomInfo: validatedRoomInfo }) {
  const connectionsRef = useRef({});
  const connections = connectionsRef.current;
  const mediaInitPromiseRef = useRef(null);
  const { url } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const roomCode = String(url || window.location.pathname.split("/").filter(Boolean).pop() || "");
  const initialSession = (() => {
    const candidate = location.state?.guestSession || getGuestSession(roomCode);
    return isGuestSessionValid(candidate, roomCode) ? candidate : null;
  })();
  const [guestSession, setGuestSessionState] = useState(initialSession);
  const activeSessionRef = useRef(initialSession);
  const [roomRole, setRoomRole] = useState(initialSession?.role || "guest");
  const [roomParticipants, setRoomParticipants] = useState([]);
  const [waitingList, setWaitingList] = useState([]);
  const [roomInfo] = useState(
    validatedRoomInfo || { isGuestRoom: false, requiresPasscode: false, waitingRoomEnabled: false }
  );
  const [roomNotice, setRoomNotice] = useState("");
  const [roomJoinError, setRoomJoinError] = useState("");
  const [inviteCopied, setInviteCopied] = useState(false);
  const [busyConnect, setBusyConnect] = useState(false);
  const [duration, setDuration] = useState(0);
  const [connectionStatus, setConnectionStatus] = useState("connecting");
  const [mediaStatus, setMediaStatus] = useState("idle");
  const [mediaIssue, setMediaIssue] = useState(null);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const playAttemptRef = useRef(0);
  const peerStatsLoggedRef = useRef(new Set());
  const endingMeetingRef = useRef(false);
  const exitHandledRef = useRef(false);
  const [lobbyPasscode, setLobbyPasscode] = useState("");
  var socketRef = useRef();
  let socketIdRef = useRef();

  const { userData } = useContext(AuthContext);
  const authProfileName = userData?.name || "";
  const authToken = () => localStorage.getItem("token") || "";
  const isAuthenticated = () => !!authToken();
  const navigateAfterMeeting = (notice) => {
    navigate(isAuthenticated() ? "/home" : "/", {
      replace: true,
      state: notice ? { meetingNotice: notice } : undefined,
    });
  };

  let localVideoref = useRef();

  let [videoAvailable, setVideoAvailable] = useState(true);

  let [audioAvailable, setAudioAvailable] = useState(true);

  const [video, setVideoState] = useState(false);

  const [audio, setAudioState] = useState(true);

  const [screen, setScreen] = useState(false);

  const isCompactViewport = () => typeof window !== "undefined" && window.innerWidth <= 768;
  const [compactViewport, setCompactViewport] = useState(isCompactViewport);
  let [showModal, setModalState] = useState(false);
  const setModal = (updater) => {
    setModalState((current) => {
      const next = typeof updater === "function" ? updater(current) : updater;
      showModalRef.current = next;
      return next;
    });
  };
  const [showControlsPanel, setShowControlsPanel] = useState(() => !isCompactViewport());

  useEffect(() => {
    const syncViewport = () => {
      const compact = isCompactViewport();
      setCompactViewport(compact);
      if (compact) {
        setShowControlsPanel(false);
      } else {
        setModal(false);
        setShowControlsPanel(true);
      }
    };
    window.addEventListener("resize", syncViewport);
    return () => window.removeEventListener("resize", syncViewport);
  }, []);

  let [screenAvailable, setScreenAvailable] = useState();

  let [messages, setMessages] = useState([]);

  let [message, setMessage] = useState("");

  const [newMessages, setNewMessages] = useState(0);
  const seenMessageIdsRef = useRef(new Set());
  const showModalRef = useRef(false);

  let [askForUsername, setAskForUsername] = useState(true);

  let [username, setUsername] = useState(authProfileName || guestSession?.displayName || "");

  let [videos, setVideos] = useState([]);

  // TODO
  // if(isChrome() === false) {

  // }

  const activeSpeakers = useAudioActivity(videos, audio && audioAvailable);
  const mediaSendersRef = useRef(new Map());
  const peerStateRef = useRef(new Map());
  const peerStreamsRef = useRef(new Map());
  const deviceStateRef = useRef(new Map());
  const pendingSignalsRef = useRef(new Map());
  const cameraTrackRef = useRef(null);
  const screenTrackRef = useRef(null);
  const previousCameraStateRef = useRef(false);

  const closePeer = (peerId) => {
    const pc = connections[peerId];
    if (pc) {
      try { pc.close(); } catch (e) { /* ignore */ }
    }
    delete connections[peerId];
    peerStateRef.current.delete(peerId);
    peerStreamsRef.current.delete(peerId);
    deviceStateRef.current.delete(peerId);
    pendingSignalsRef.current.delete(peerId);
    peerStatsLoggedRef.current.delete(peerId);
    for (const key of mediaSendersRef.current.keys()) {
      if (key.startsWith(`${peerId}:`)) mediaSendersRef.current.delete(key);
    }
    refreshMediaStatus();
    if (!Object.keys(connections).length) {
      setMediaIssue((current) => current?.type === "permission" ? current : null);
    }
  };

  const closeAllPeers = () => {
    Object.keys(connections).forEach(closePeer);
    setMediaStatus("idle");
  };

  const playRemoteVideos = (allowRetry = true) => {
    const elements = Array.from(document.querySelectorAll("video[data-socket]"))
      .filter((element) => element.srcObject);
    const generation = ++playAttemptRef.current;
    if (!elements.length) {
      setAudioBlocked(false);
      return;
    }
    // Mobile browsers reject play() with NotAllowedError (autoplay policy) or
    // AbortError (srcObject/metadata race). Never ignore either: leave the
    // unlock prompt up until every remote element is actually playing.
    let failed = false;
    let pending = 0;
    const settle = (ok) => {
      if (generation !== playAttemptRef.current) return;
      if (!ok) failed = true;
      pending -= 1;
      if (pending === 0) setAudioBlocked(failed);
    };
    elements.forEach((element) => {
      try {
        const result = element.play();
        if (result && typeof result.then === "function") {
          pending += 1;
          result.then(() => settle(true), () => settle(false));
        } else if (element.paused) {
          failed = true;
        }
      } catch {
        failed = true;
      }
    });
    if (pending === 0) setAudioBlocked(failed);
    else if (allowRetry) {
      // One AbortError retry for srcObject/metadata races; if still paused,
      // wait for the user's "Enable audio" tap instead of polling forever.
      window.setTimeout(() => {
        const paused = Array.from(document.querySelectorAll("video[data-socket]"))
          .some((element) => element.srcObject && element.paused);
        if (paused) playRemoteVideos(false);
      }, 400);
    }
  };

  const enableRemoteAudio = () => {
    playRemoteVideos();
  };

  const refreshMediaStatus = useCallback(() => {
    const states = Array.from(peerStateRef.current.values()).map((peer) => peer.mediaStatus || "connecting");
    if (!states.length) setMediaStatus("idle");
    else if (states.includes("failed")) setMediaStatus("failed");
    else if (states.includes("connected") && states.every((state) => state === "connected")) setMediaStatus("connected");
    else setMediaStatus("connecting");
  }, []);

  // Remote video/audio indicators require BOTH a confirmed live peer connection
  // with received tracks AND the peer's current device control state. A socket
  // "media-status" event alone never marks media as flowing.
  const syncRemoteVideoItem = useCallback((socketId) => {
    const stream = peerStreamsRef.current.get(socketId);
    const peer = peerStateRef.current.get(socketId);
    const device = deviceStateRef.current.get(socketId) || {};
    const mediaConnected = peer?.mediaStatus === "connected";
    const videoTrack = stream?.getVideoTracks?.()[0];
    const audioTrack = stream?.getAudioTracks?.()[0];
    const videoLive = mediaConnected
      && device.videoEnabled !== false
      && !!(videoTrack && videoTrack.readyState === "live" && !videoTrack.muted);
    const audioLive = mediaConnected
      && device.audioEnabled !== false
      && !!(audioTrack && audioTrack.readyState === "live" && !audioTrack.muted);
    const screenSharing = !!device.screenSharing;

    setVideos((items) => items.map((item) => {
      if (item.socketId !== socketId) return item;
      if (
        item.videoEnabled === videoLive
        && item.audioEnabled === audioLive
        && item.screenSharing === screenSharing
      ) return item;
      return { ...item, videoEnabled: videoLive, audioEnabled: audioLive, screenSharing };
    }));
  }, []);

  const syncAllRemoteVideos = useCallback(() => {
    for (const socketId of peerStreamsRef.current.keys()) {
      syncRemoteVideoItem(socketId);
    }
  }, [syncRemoteVideoItem]);

  const renegotiatePeer = useCallback(async (peerId, { iceRestart = false, countAttempt = true } = {}) => {
    const pc = connectionsRef.current[peerId];
    const state = peerStateRef.current.get(peerId);
    if (!pc || connectionsRef.current[peerId] !== pc || pc.signalingState === "closed" || !socketRef.current || !state) return false;
    if (state.makingOffer || pc.signalingState !== "stable") return false;
    try {
      state.makingOffer = true;
      if (iceRestart) {
        // restartIce() only takes effect when the next offer has iceRestart: true.
        try { pc.restartIce(); } catch { /* ignore */ }
        state.iceRestartInFlight = true;
        state.connectingSince = Date.now();
        state.disconnectedAt = null;
        if (countAttempt) state.iceRestartAttempts += 1;
      }
      const offer = await pc.createOffer({ iceRestart });
      if (connectionsRef.current[peerId] !== pc || pc.signalingState === "closed") return false;
      await pc.setLocalDescription(offer);
      socketRef.current.emit("signal", peerId, JSON.stringify({ sdp: pc.localDescription, iceRestart }));
      return true;
    } catch (err) {
      state.iceRestartInFlight = false;
      state.lastError = "signaling";
      console.warn("WebRTC renegotiation failed", { iceRestart, error: err?.name || "error" });
      setMediaIssue((current) => current?.type === "permission" ? current : {
        type: "signaling",
        retrying: false,
        message: "Could not exchange WebRTC connection details with a participant. Check your connection or rejoin the meeting.",
      });
      return false;
    } finally {
      state.makingOffer = false;
    }
  }, [connectionsRef]);

  const handlePeerFailure = useCallback((peerId, reason) => {
    const state = peerStateRef.current.get(peerId);
    const pc = connectionsRef.current[peerId];
    if (!state || !pc || connectionsRef.current[peerId] !== pc || pc.signalingState === "closed") return;
    state.mediaStatus = "failed";
    state.lastError = "ice";
    refreshMediaStatus();
    syncRemoteVideoItem(peerId);

    // Capture the attempt count once so React's deferred state updater cannot
    // read a later mutated value and show an impossible retry number.
    const attempts = state.iceRestartAttempts;
    const attemptsLeft = attempts < MAX_ICE_RESTART_ATTEMPTS;
    console.warn("WebRTC direct connection failed", {
      reason,
      connection: pc.connectionState,
      ice: pc.iceConnectionState,
      gathering: pc.iceGatheringState,
      attempts,
    });
    setMediaIssue((current) => current?.type === "permission" ? current : {
      type: "ice",
      retrying: attemptsLeft,
      message: attemptsLeft
        ? `Direct peer-to-peer connection failed (${reason}). Retrying ICE restart (${attempts + 1}/${MAX_ICE_RESTART_ATTEMPTS})…`
        : `Direct peer-to-peer connection failed (${reason}). No direct path is available; retries exhausted.`,
    });

    if (!attemptsLeft || state.iceRestartInFlight) return;
    if (state.polite) {
      // The impolite peer owns the ICE-restart offer so both sides never offer at once.
      socketRef.current?.emit("signal", peerId, JSON.stringify({ renegotiate: true, iceRestart: true }));
    } else {
      renegotiatePeer(peerId, { iceRestart: true });
    }
  }, [renegotiatePeer, refreshMediaStatus, syncRemoteVideoItem, connectionsRef]);

  useEffect(() => {
    const checkPeerHealth = () => {
      const now = Date.now();
      for (const [peerId, state] of peerStateRef.current.entries()) {
        const pc = connectionsRef.current[peerId];
        if (!pc || connectionsRef.current[peerId] !== pc || pc.signalingState === "closed") continue;
        if (state.mediaStatus === "connected") continue;

        // Real connection recovery can settle without another state-change event
        // after an ICE restart; verify both states before clearing a failure.
        if (
          (pc.connectionState === "connected" || pc.connectionState === "completed")
          && (pc.iceConnectionState === "connected" || pc.iceConnectionState === "completed")
        ) {
          state.mediaStatus = "connected";
          state.connectingSince = Date.now();
          state.disconnectedAt = null;
          state.iceRestartAttempts = 0;
          state.iceRestartInFlight = false;
          state.lastError = null;
          refreshMediaStatus();
          syncRemoteVideoItem(peerId);
          setMediaIssue((current) => current?.type === "permission" ? current : null);
          continue;
        }

        if (state.mediaStatus === "failed") {
          // An ICE restart offer that never got an answer must be released for retry.
          if (state.iceRestartInFlight && now - state.connectingSince >= ICE_CONNECT_TIMEOUT_MS) {
            state.iceRestartInFlight = false;
          } else {
            continue;
          }
        } else if (
          (pc.iceConnectionState === "disconnected" || pc.connectionState === "disconnected")
          && state.disconnectedAt
          && now - state.disconnectedAt >= ICE_DISCONNECT_GRACE_MS
        ) {
          handlePeerFailure(peerId, "disconnected");
          continue;
        } else if (now - state.connectingSince >= ICE_CONNECT_TIMEOUT_MS) {
          console.warn("WebRTC ICE connect timeout", {
            connection: pc.connectionState,
            ice: pc.iceConnectionState,
            gathering: pc.iceGatheringState,
          });
          handlePeerFailure(peerId, "timeout");
          continue;
        }
        syncRemoteVideoItem(peerId);
      }
      syncAllRemoteVideos();
    };
    const timer = window.setInterval(checkPeerHealth, 600);
    return () => window.clearInterval(timer);
  }, [handlePeerFailure, refreshMediaStatus, syncAllRemoteVideos, syncRemoteVideoItem, connectionsRef]);

  // Diagnostic only: logs the selected candidate type (host/srflx/relay), never IPs.
  const logSelectedCandidatePair = async (peerId, pc) => {
    if (peerStatsLoggedRef.current.has(peerId)) return;
    try {
      const stats = await pc.getStats();
      let selected = null;
      stats.forEach((report) => {
        if (report.type === "candidate-pair" && (report.nominated || report.selected)) {
          selected = report;
        }
      });
      if (!selected) return;
      const local = stats.get(selected.localCandidateId);
      const remote = stats.get(selected.remoteCandidateId);
      peerStatsLoggedRef.current.add(peerId);
      console.info("WebRTC selected candidate pair", {
        state: selected.state,
        localType: local?.candidateType || null,
        remoteType: remote?.candidateType || null,
      });
    } catch {
      // getStats() is best-effort diagnostics.
    }
  };

  const attachPeerDiagnostics = (peerId, pc) => {
    const update = (reason) => {
      const state = peerStateRef.current.get(peerId);
      if (!state || connections[peerId] !== pc || pc.signalingState === "closed") return;
      const connection = pc.connectionState;
      const ice = pc.iceConnectionState;
      let status = "connecting";
      if (connection === "failed" || ice === "failed") {
        status = "failed";
      } else if (connection === "disconnected" || ice === "disconnected") {
        if (!state.disconnectedAt) state.disconnectedAt = Date.now();
        status = Date.now() - state.disconnectedAt >= ICE_DISCONNECT_GRACE_MS ? "failed" : "connecting";
      } else if (
        (connection === "connected" || connection === "completed")
        && (ice === "connected" || ice === "completed")
      ) {
        status = "connected";
      }
      state.mediaStatus = status;
      refreshMediaStatus();
      syncRemoteVideoItem(peerId);

      if (status === "connected") {
        state.connectingSince = Date.now();
        state.disconnectedAt = null;
        state.iceRestartAttempts = 0;
        state.iceRestartInFlight = false;
        state.lastError = null;
        setMediaIssue((current) => (current && current.type !== "permission" ? null : current));
        logSelectedCandidatePair(peerId, pc);
      } else if (status === "failed") {
        handlePeerFailure(peerId, reason);
      }
    };

    pc.oniceconnectionstatechange = () => update("ice");
    pc.onconnectionstatechange = () => update("connection");
    pc.onicecandidateerror = (event) => {
      // Log only the error code and states; never candidate IPs or credentials.
      console.warn("WebRTC ICE candidate error", {
        errorCode: event?.errorCode,
        gathering: pc.iceGatheringState,
        ice: pc.iceConnectionState,
      });
    };
  };

  const flushPendingIceCandidates = async (pc) => {
    const pending = pc.pendingIceCandidates?.splice(0) || [];
    for (const candidate of pending) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        console.warn("Pending ICE candidate failed:", err?.name || "error");
      }
    }
  };

  // Returns true only when a fallback addTrack requires a fresh offer.
  // replaceTrack on an existing "sendrecv" transceiver never needs renegotiation.
  const replacePublishedTrack = async (peerId, kind, track) => {
    const pc = connections[peerId];
    if (!pc || pc.signalingState === "closed") return false;
    let sender = mediaSendersRef.current.get(`${peerId}:${kind}`);
    if (!sender) {
      sender = pc.getSenders().find((item) => item.track?.kind === kind);
    }
    if (sender) {
      try {
        await sender.replaceTrack(track);
        if (track) sender.track = track;
        mediaSendersRef.current.set(`${peerId}:${kind}`, sender);
        return false;
      } catch (err) {
        console.log("replaceTrack failed:", err);
      }
    }
    if (track) {
      try {
        const stream = window.localStream && window.localStream.getTracks().includes(track)
          ? window.localStream
          : new MediaStream([track]);
        const added = pc.addTrack(track, stream);
        mediaSendersRef.current.set(`${peerId}:${kind}`, added);
        return true;
      } catch (err) {
        console.log("addTrack failed:", err);
      }
    }
    return false;
  };

  // On an answerer, setRemoteDescription(offer) creates fresh transceivers for the
  // offer's m-lines; pre-created unassociated transceivers are never negotiated.
  // Attach the local camera/mic to the offer-associated senders before answering.
  const syncTransceiverSenders = async (peerId) => {
    const pc = connections[peerId];
    if (!pc || pc.signalingState === "closed") return;
    const cameraTrack = cameraTrackRef.current;
    const audioTrack = window.localStream?.getAudioTracks()[0] || null;
    for (const transceiver of pc.getTransceivers()) {
      if (transceiver.mid === null || transceiver.direction === "inactive") continue;
      const kind = transceiver.receiver?.track?.kind || transceiver.sender?.track?.kind;
      if (kind !== "video" && kind !== "audio") continue;
      // Chrome creates transceivers for remote m-lines as "recvonly"; enable
      // sending on them so the answer negotiates sendrecv in both directions.
      if (transceiver.direction === "recvonly") {
        transceiver.direction = "sendrecv";
      }
      const track = kind === "video" ? cameraTrack : audioTrack;
      if (track && track.readyState === "live" && transceiver.sender.track !== track) {
        try {
          await transceiver.sender.replaceTrack(track);
        } catch (err) {
          console.log("replaceTrack failed:", err);
        }
      }
      mediaSendersRef.current.set(`${peerId}:${kind}`, transceiver.sender);
    }
  };

  const publishTrackToPeers = async (kind, track) => {
    await Promise.all(Object.keys(connections).filter((id) => id !== socketIdRef.current).map(async (peerId) => {
      const needsOffer = await replacePublishedTrack(peerId, kind, track);
      if (!needsOffer) return;
      const state = peerStateRef.current.get(peerId);
      if (state && !state.polite) {
        renegotiatePeer(peerId);
      } else {
        socketRef.current?.emit("signal", peerId, JSON.stringify({ renegotiate: true }));
      }
    }));
  };

  useEffect(() => {
    if (askForUsername) {
      setDuration(0);
      return undefined;
    }
    const startedAt = Date.now();
    setDuration(0);
    const timer = window.setInterval(() => {
      setDuration(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [askForUsername]);

  useEffect(() => {
    let cancelled = false;
    const initializeMedia = async () => {
      await getPermissions();
      if (cancelled) return;
      if (localVideoref.current && window.localStream) {
        localVideoref.current.srcObject = window.localStream;
        try {
          await localVideoref.current.play();
        } catch {
          // Autoplay may be deferred until user interaction; controls remain usable.
        }
      }
    };
    mediaInitPromiseRef.current = initializeMedia();
    return () => {
      cancelled = true;
      mediaInitPromiseRef.current = null;
      stopLocalMedia();
      try { screenTrackRef.current?.stop(); } catch { /* ignore */ }
      closeAllPeers();
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  let getDislayMedia = () => {
    if (!screen) return;
    if (typeof navigator.mediaDevices?.getDisplayMedia !== "function") {
      setRoomJoinError("Screen sharing is not supported in this browser.");
      setScreen(false);
      return;
    }
    navigator.mediaDevices
      .getDisplayMedia({ video: true, audio: false })
      .then(getDislayMediaSuccess)
      .catch((error) => {
        setScreen(false);
        if (error?.name !== "NotAllowedError") {
          setRoomJoinError("Could not start screen sharing. Please try again.");
        }
      });
  };

  const getPermissions = async () => {
    let permissionDenied = false;
    try {
      let videoStream = null;
      let audioStream = null;

      // Request camera and microphone together first (single permission prompt on
      // mobile browsers), then fall back to separate requests if either is denied.
      try {
        const combined = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: true,
        });
        videoStream = combined;
        audioStream = combined;
      } catch (combinedError) {
        permissionDenied = combinedError?.name === "NotAllowedError";
        try {
          videoStream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 1280 }, height: { ideal: 720 } },
            audio: false,
          });
        } catch (error) {
          if (error?.name === "NotAllowedError") permissionDenied = true;
          videoStream = null;
        }

        try {
          audioStream = await navigator.mediaDevices.getUserMedia({
            video: false,
            audio: true,
          });
        } catch (error) {
          if (error?.name === "NotAllowedError") permissionDenied = true;
          audioStream = null;
        }
      }

      const videoTrack = videoStream?.getVideoTracks()[0] || null;
      const audioTrack = audioStream?.getAudioTracks()[0] || null;
      const tracks = [];
      if (videoTrack) tracks.push(videoTrack);
      if (audioTrack) tracks.push(audioTrack);

      const userMediaStream = tracks.length ? new MediaStream(tracks) : null;
      window.localStream = userMediaStream;
      cameraTrackRef.current = videoTrack;

      if (videoStream && videoTrack) {
        setVideoAvailable(true);
      } else {
        setVideoAvailable(false);
        setVideoState(false);
      }
      setAudioAvailable(!!audioTrack);
      setAudioState(!!audioTrack);
      setScreenAvailable(typeof navigator.mediaDevices?.getDisplayMedia === "function");
      // A combined mobile permission prompt can be denied before the first user
      // gesture while the separate video/audio retries succeed. Only report a
      // block when at least one track is actually missing.
      const permissionBlocked = permissionDenied && (!videoTrack || !audioTrack);
      if (permissionBlocked || (!videoTrack && !audioTrack)) {
        setMediaIssue({
          type: "permission",
          retrying: false,
          message: permissionBlocked
            ? "Camera or microphone permission was blocked. Allow access in your browser settings and rejoin to restore audio and video."
            : "No camera or microphone was available on this device. Check your device connections and browser permissions.",
        });
      } else if (videoTrack && audioTrack) {
        setMediaIssue((current) => current?.type === "permission" ? null : current);
      }

      if (videoTrack) {
        videoTrack.enabled = false;
        setVideoState(false);
        previousCameraStateRef.current = false;
      }
      if (audioTrack) {
        audioTrack.enabled = true;
        setAudioState(true);
      }

      if (localVideoref.current) {
        localVideoref.current.srcObject = userMediaStream;
      }

      videoStream?.getTracks().forEach((track) => {
        if (track !== videoTrack && track !== audioTrack) track.stop();
      });
    } catch (error) {
      console.warn("Media permission setup failed:", error?.name || "error");
      setVideoAvailable(false);
      setAudioAvailable(false);
      setVideoState(false);
      setAudioState(false);
      setScreenAvailable(typeof navigator.mediaDevices?.getDisplayMedia === "function");
      setMediaIssue({
        type: "permission",
        retrying: false,
        message: error?.name === "NotAllowedError"
          ? "Camera or microphone permission was blocked. Allow access in your browser settings and rejoin to restore audio and video."
          : "Could not access your camera or microphone. Check your device and browser permissions.",
      });
    }
  };

  useEffect(() => {
    if (video !== undefined && audio !== undefined) {
      getUserMedia();
      console.log("SET STATE HAS ", video, audio);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [video, audio]);
  // Reflect lobby camera/mic toggles on the preview stream.
  useEffect(() => {
    if (!askForUsername || !window.localStream) return;
    window.localStream.getVideoTracks().forEach((track) => { track.enabled = !!video; });
    window.localStream.getAudioTracks().forEach((track) => { track.enabled = !!audio; });
  }, [video, audio, askForUsername]);

  let getMedia = async () => {
    if (mediaInitPromiseRef.current) {
      await mediaInitPromiseRef.current;
    }
    const cameraTrack = cameraTrackRef.current;
    if (cameraTrack && cameraTrack.readyState === "live") {
      cameraTrack.enabled = !!(video && videoAvailable);
    } else if (cameraTrack) {
      cameraTrackRef.current = null;
      setVideoAvailable(false);
      setVideoState(false);
    }
    const audioTrack = window.localStream?.getAudioTracks()[0];
    if (audioTrack) audioTrack.enabled = !!(audio && audioAvailable);
    setVideoState(!!(cameraTrackRef.current && videoAvailable && cameraTrackRef.current.enabled));
    setAudioState(!!(audioTrack && audioAvailable && audioTrack.enabled));
    connectToSocketServer();
  };

  let getUserMedia = () => {
    const cameraTrack = cameraTrackRef.current;
    const audioTrack = window.localStream?.getAudioTracks()[0] || null;

    if (cameraTrack) {
      cameraTrack.enabled = !!(video && videoAvailable);
      setVideoState(cameraTrack.enabled);
    }
    if (audioTrack) {
      audioTrack.enabled = !!(audio && audioAvailable);
      setAudioState(audioTrack.enabled);
    }

    if (socketRef.current && socketIdRef.current) {
      socketRef.current.emit("media-status", {
        videoEnabled: !!(cameraTrack && cameraTrack.enabled),
        audioEnabled: !!(audioTrack && audioTrack.enabled),
        screenSharing: !!screen,
      });
    }

    // While presenting, the video sender carries the screen track, not the camera.
    if (!screen) {
      publishTrackToPeers("video", cameraTrack && cameraTrack.enabled ? cameraTrack : null);
    }
    publishTrackToPeers("audio", audioTrack && audioTrack.enabled ? audioTrack : null);
  };

  let getDislayMediaSuccess = (stream) => {
    const displayTrack = stream.getVideoTracks()[0] || null;
    if (!displayTrack) {
      setRoomJoinError("Screen sharing is unavailable in this browser.");
      setScreen(false);
      return;
    }

    const previousCameraTrack = cameraTrackRef.current;
    previousCameraStateRef.current = !!(previousCameraTrack && previousCameraTrack.enabled);
    screenTrackRef.current = displayTrack;
    displayTrack.onended = () => stopScreenShare(true);

    setScreen(true);
    if (localVideoref.current) {
      localVideoref.current.srcObject = stream;
    }

    publishTrackToPeers("video", displayTrack);
    socketRef.current?.emit("screen-share-status", { sharing: true });
  };

  const stopScreenShare = (nativeStop = false) => {
    const displayTrack = screenTrackRef.current;
    if (displayTrack) {
      displayTrack.onended = null;
      try { displayTrack.stop(); } catch { /* ignore */ }
    }
    screenTrackRef.current = null;
    setScreen(false);

    const cameraTrack = cameraTrackRef.current;
    if (cameraTrack) {
      cameraTrack.enabled = !!previousCameraStateRef.current;
    }
    setVideoState(!!(cameraTrack && previousCameraStateRef.current));

    if (localVideoref.current) {
      localVideoref.current.srcObject = window.localStream;
    }

    publishTrackToPeers("video", cameraTrack && cameraTrack.enabled ? cameraTrack : null);
    socketRef.current?.emit("screen-share-status", { sharing: false });
    if (nativeStop) setRoomNotice("");
  };

  let gotMessageFromServer = async (fromId, message) => {
    let signal;
    try {
      signal = typeof message === "string" ? JSON.parse(message) : message;
    } catch (error) {
      console.log("Invalid WebRTC signal:", error);
      return;
    }

    if (fromId === socketIdRef.current) return;
    const pc = connections[fromId];
    const state = peerStateRef.current.get(fromId);
    if (!pc || pc.signalingState === "closed" || !state) {
      // A signal can arrive before the peer's user-joined setup finishes.
      const queue = pendingSignalsRef.current.get(fromId) || [];
      queue.push({
        sdp: signal.sdp,
        ice: signal.ice,
        renegotiate: signal.renegotiate,
        iceRestart: signal.iceRestart,
      });
      pendingSignalsRef.current.set(fromId, queue);
      return;
    }

    if (state.ignoreOffer && pc.signalingState === "stable") {
      state.ignoreOffer = false;
    }

    if (signal.renegotiate && !state.polite) {
      renegotiatePeer(fromId, {
        iceRestart: !!signal.iceRestart,
        countAttempt: !state.iceRestartInFlight,
      });
      return;
    }

    if (state.ignoreOffer && signal.ice) return;

    if (signal.sdp) {
      const description = new RTCSessionDescription(signal.sdp);
      try {
        // Perfect-negotiation collision handling: the impolite peer's offer wins,
        // the polite peer rolls back its local offer and accepts the remote one.
        const offerCollision = description.type === "offer"
          && (state.makingOffer || pc.signalingState !== "stable");
        state.ignoreOffer = !state.polite && offerCollision;
        if (state.ignoreOffer) return;

        if (offerCollision) {
          await pc.setLocalDescription({ type: "rollback" });
        }
        state.isSettingRemoteAnswerPending = description.type === "answer";
        await pc.setRemoteDescription(description);
        state.isSettingRemoteAnswerPending = false;

        // A successful restart offer/answer means fresh ICE credentials are now
        // in play; give them a fresh connect window before timing out again.
        if (signal.iceRestart || state.iceRestartInFlight) {
          state.iceRestartInFlight = false;
          state.connectingSince = Date.now();
          state.disconnectedAt = null;
        }
        await flushPendingIceCandidates(pc);

        if (description.type === "offer") {
          await syncTransceiverSenders(fromId);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          socketRef.current?.emit(
            "signal",
            fromId,
            JSON.stringify({ sdp: pc.localDescription })
          );
        }
      } catch (error) {
        state.isSettingRemoteAnswerPending = false;
        state.lastError = "signaling";
        state.connectingSince = Date.now();
        console.warn("Remote SDP failed:", error?.name || "error");
        setMediaIssue((current) => current?.type === "permission" ? current : {
          type: "signaling",
          retrying: false,
          message: "Could not exchange WebRTC connection details with a participant. Check your connection or rejoin the meeting.",
        });
      }
      return;
    }

    if (signal.ice) {
      if (pc.remoteDescription && !state.isSettingRemoteAnswerPending) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(signal.ice));
        } catch (error) {
          console.warn("ICE candidate failed:", error?.name || "error");
        }
      } else {
        pc.pendingIceCandidates = pc.pendingIceCandidates || [];
        pc.pendingIceCandidates.push(signal.ice);
      }
    }
  };

  const stopLocalMedia = () => {
    try {
      window.localStream?.getTracks().forEach((track) => track.stop());
      cameraTrackRef.current?.stop?.();
      screenTrackRef.current?.stop?.();
    } catch (e) {
      console.log(e);
    }
  };

  const leaveMeetingScreen = (notice) => {
    if (exitHandledRef.current) return;
    exitHandledRef.current = true;
    endingMeetingRef.current = false;
    stopLocalMedia();
    clearGuestSession(roomCode);
    activeSessionRef.current = null;
    setGuestSessionState(null);
    setRoomParticipants([]);
    setWaitingList([]);
    setRoomRole("guest");
    setRoomNotice(notice);
    setConnectionStatus("connecting");
    setAudioBlocked(false);
    if (socketRef.current) socketRef.current.disconnect();

    closeAllPeers();

    // Removal/end/decline events return users to the correct application area,
    // never to the logout/auth cleanup path.
    navigateAfterMeeting(notice);
  };

  let connectToSocketServer = () => {
    if (socketRef.current) return;
    socketRef.current = io(server_url, {
      transports: ["websocket", "polling"],
    });

    socketRef.current.on("signal", gotMessageFromServer);

    socketRef.current.on("disconnect", () => {
      setConnectionStatus("connecting");
      socketIdRef.current = null;
      closeAllPeers();
      setVideos([]);
      setAudioBlocked(false);
    });

    socketRef.current.on("connect", () => {
      setConnectionStatus("connected");
      socketIdRef.current = socketRef.current.id;
      const session = activeSessionRef.current;

      if (session && isGuestSessionValid(session, roomCode)) {
        socketRef.current.emit(
          "join-room",
          {
            roomCode,
            name: session.displayName || "Guest",
            guestToken: session.guestToken,
            userToken: authToken(),
          },
          (res) => {
            if (res && res.ok) {
              setRoomRole(res.role || "guest");
              setRoomJoinError("");
              const cameraTrack = cameraTrackRef.current;
              const audioTrack = window.localStream?.getAudioTracks()[0];
              socketRef.current.emit("media-status", {
                videoEnabled: !!(cameraTrack && cameraTrack.enabled),
                audioEnabled: !!(audioTrack && audioTrack.enabled),
                screenSharing: !!screen,
              });
            } else if (res && res.waiting) {
              // Stay connected while waiting so host approval and meeting-ended
              // notifications can reach this socket.
              setRoomJoinError(res.message || "Waiting for host approval.");
            } else {
              setRoomJoinError(res?.message || "Unable to join this meeting.");
              const expired = /expired|invalid|no longer active|has ended/i.test(res?.message || "");
              if (expired) leaveMeetingScreen(res.message);
              else {
                setAskForUsername(true);
                if (socketRef.current) socketRef.current.disconnect();
              }
            }
          }
        );
      } else if (!roomInfo.isGuestRoom && !roomInfo.requiresPasscode) {
        // Legacy registered-user / direct-room behavior
        socketRef.current.emit("join-call", window.location.href);
        const cameraTrack = cameraTrackRef.current;
        const audioTrack = window.localStream?.getAudioTracks()[0];
        socketRef.current.emit("media-status", {
          videoEnabled: !!(cameraTrack && cameraTrack.enabled),
          audioEnabled: !!(audioTrack && audioTrack.enabled),
          screenSharing: !!screen,
        });
      } else {
        setRoomJoinError("Please enter your display name to join this meeting.");
        setAskForUsername(true);
        socketRef.current.disconnect();
      }
    });

    socketRef.current.on("room-participants", (data) => {
      setRoomParticipants(data.participants || []);
      const me = (data.participants || []).find((p) => p.socketId === socketIdRef.current);
      if (me) setRoomRole(me.role);
    });

    socketRef.current.on("media-status", ({ socketId, videoEnabled, audioEnabled, screenSharing }) => {
      if (!socketId) return;
      // Device control state only. Actual media delivery is verified separately
      // via RTCPeerConnection state and received MediaStreamTracks.
      deviceStateRef.current.set(socketId, {
        videoEnabled: !!videoEnabled,
        audioEnabled: !!audioEnabled,
        screenSharing: !!screenSharing,
      });
      setRoomParticipants((participants) => participants.map((participant) =>
        participant.socketId === socketId
          ? { ...participant, micEnabled: !!audioEnabled, cameraEnabled: !!videoEnabled, screenSharing: !!screenSharing }
          : participant
      ));
      syncRemoteVideoItem(socketId);
    });

    socketRef.current.on("screen-share-status", ({ socketId, sharing }) => {
      if (!socketId) return;
      deviceStateRef.current.set(socketId, {
        ...(deviceStateRef.current.get(socketId) || {}),
        screenSharing: !!sharing,
      });
      setRoomParticipants((participants) => participants.map((participant) =>
        participant.socketId === socketId
          ? { ...participant, screenSharing: !!sharing }
          : participant
      ));
      setVideos((items) => items.map((item) =>
        item.socketId === socketId ? { ...item, screenSharing: !!sharing } : item
      ));
    });

    socketRef.current.on("waiting-list", (data) => {
      setWaitingList(data.waiting || []);
    });

    socketRef.current.on("room-error", (data) => {
      leaveMeetingScreen(data?.message || "Unable to join this meeting.");
    });

    socketRef.current.on("waiting-room", () => {
      setRoomNotice("You are in the waiting room. The host will admit you shortly.");
    });

    socketRef.current.on("waiting-room-approved", () => {
      setRoomNotice("");
      setRoomJoinError("");
      setRoomRole("guest");
    });

    socketRef.current.on("waiting-room-denied", () => {
      leaveMeetingScreen("The host declined your request to join this meeting.");
    });

    socketRef.current.on("removed-by-host", () => {
      leaveMeetingScreen("The host removed you from the meeting.");
    });

    const handleMeetingEnded = () => {
      leaveMeetingScreen(
        endingMeetingRef.current
          ? "You ended this meeting."
          : "The host has ended this meeting."
      );
    };

    socketRef.current.on("meeting-ended", handleMeetingEnded);
    socketRef.current.on("room-ended", handleMeetingEnded);

    socketRef.current.on("chat-message", addMessage);

    socketRef.current.on("user-left", (id) => {
      closePeer(id);
      setVideos((videos) => videos.filter((video) => video.socketId !== id));
      setRoomParticipants((participants) => participants.filter((p) => p.socketId !== id));
    });

    socketRef.current.on("user-joined", async (id, clients) => {
      for (const socketListId of (clients || [])) {
        if (socketListId === socketIdRef.current) continue;
        if (connections[socketListId] && connections[socketListId].signalingState !== "closed") continue;

        const pc = new RTCPeerConnection(peerConfigConnections);
        // Deterministic role: the smaller socket id offers, the larger one answers.
        // Both sides create transceivers so neither rejects the other's SDP.
        const isOfferer = String(socketIdRef.current || "") < String(socketListId || "");
        peerStateRef.current.set(socketListId, {
          polite: !isOfferer,
          makingOffer: false,
          ignoreOffer: false,
          isSettingRemoteAnswerPending: false,
          mediaStatus: "connecting",
          iceRestartAttempts: 0,
          iceRestartInFlight: false,
          connectingSince: Date.now(),
          disconnectedAt: null,
          lastError: null,
        });
        connections[socketListId] = pc;
        pc.pendingIceCandidates = [];
        attachPeerDiagnostics(socketListId, pc);
        refreshMediaStatus();

        pc.onicecandidate = (event) => {
          if (event.candidate && socketRef.current) {
            socketRef.current.emit(
              "signal",
              socketListId,
              JSON.stringify({ ice: event.candidate })
            );
          }
        };

        pc.ontrack = (event) => {
          const track = event.track;
          if (!track) return;

          // One stable MediaStream per peer; add every received track explicitly so
          // audio and video never overwrite each other or split across stream IDs.
          let stream = peerStreamsRef.current.get(socketListId);
          if (!stream) {
            stream = new MediaStream();
            peerStreamsRef.current.set(socketListId, stream);
          }
          const addTrack = (candidate) => {
            if (candidate && !stream.getTracks().some((existing) => existing.id === candidate.id)) {
              stream.addTrack(candidate);
            }
          };
          event.streams?.[0]?.getTracks().forEach(addTrack);
          addTrack(track);

          track.onmute = () => syncRemoteVideoItem(socketListId);
          track.onunmute = () => syncRemoteVideoItem(socketListId);
          track.onended = () => syncRemoteVideoItem(socketListId);

          setVideos((items) => {
            const entry = {
              socketId: socketListId,
              stream,
              autoplay: true,
              playsinline: true,
              videoEnabled: false,
              audioEnabled: false,
              screenSharing: !!deviceStateRef.current.get(socketListId)?.screenSharing,
            };
            const existing = items.find((item) => item.socketId === socketListId);
            return existing
              ? items.map((item) => item.socketId === socketListId ? { ...item, stream } : item)
              : [...items, entry];
          });

          syncRemoteVideoItem(socketListId);
          requestAnimationFrame(() => {
            const element = document.querySelector(`[data-socket="${socketListId}"]`);
            if (element && element.srcObject !== stream) {
              element.srcObject = stream;
            }
            playRemoteVideos();
          });
        };

        try {
          if (isOfferer) {
            const localStream = window.localStream;
            const streamOptions = localStream ? { streams: [localStream] } : {};

            // The offerer creates "sendrecv" transceivers so both directions are
            // negotiated up front; later camera toggles use replaceTrack() with
            // no renegotiation. The answerer attaches its tracks to the
            // transceivers created by setRemoteDescription(offer) instead.
            const videoTransceiver = pc.addTransceiver("video", {
              direction: "sendrecv",
              ...streamOptions,
            });
            const cameraTrack = cameraTrackRef.current;
            if (cameraTrack && cameraTrack.readyState === "live") {
              await videoTransceiver.sender.replaceTrack(cameraTrack);
            }
            mediaSendersRef.current.set(`${socketListId}:video`, videoTransceiver.sender);

            const audioTransceiver = pc.addTransceiver("audio", {
              direction: "sendrecv",
              ...streamOptions,
            });
            const audioTrack = localStream?.getAudioTracks()[0] || null;
            if (audioTrack && audioTrack.readyState === "live") {
              await audioTransceiver.sender.replaceTrack(audioTrack);
            }
            mediaSendersRef.current.set(`${socketListId}:audio`, audioTransceiver.sender);

            renegotiatePeer(socketListId);
          }

          const queued = pendingSignalsRef.current.get(socketListId)?.splice(0) || [];
          for (const signal of queued) {
            await gotMessageFromServer(socketListId, JSON.stringify(signal));
          }
        } catch (err) {
          console.log("Peer setup failed:", err);
        }
      }
    });
  };



  let handleVideo = () => {
    const next = !video;
    setVideoState(next);
    previousCameraStateRef.current = next;
    const cameraTrack = cameraTrackRef.current;
    if (cameraTrack) {
      if (cameraTrack.readyState === "ended") {
        setVideoAvailable(false);
        setVideoState(false);
        previousCameraStateRef.current = false;
      } else {
        cameraTrack.enabled = next && videoAvailable;
        setVideoState(cameraTrack.enabled);
        previousCameraStateRef.current = cameraTrack.enabled;
        if (!screen) {
          publishTrackToPeers("video", cameraTrack.enabled ? cameraTrack : null);
        }
      }
    } else if (next && videoAvailable) {
      navigator.mediaDevices?.getUserMedia({ video: true, audio: false })
        .then(async (stream) => {
          const track = stream.getVideoTracks()[0];
          if (!track) return;
          cameraTrackRef.current = track;
          track.enabled = true;
          previousCameraStateRef.current = true;
          setVideoAvailable(true);
          setVideoState(true);
          const existingAudio = window.localStream?.getAudioTracks() || [];
          window.localStream = new MediaStream([track, ...existingAudio]);
          if (localVideoref.current) {
            localVideoref.current.srcObject = window.localStream;
            localVideoref.current.play?.().catch(() => {});
          }
          if (!screen) await publishTrackToPeers("video", track);
          if (existingAudio[0] && existingAudio[0].readyState === "live") {
            setMediaIssue((current) => current?.type === "permission" ? null : current);
          }
          socketRef.current?.emit("media-status", {
            videoEnabled: true,
            audioEnabled: !!(existingAudio[0] && existingAudio[0].enabled),
            screenSharing: !!screen,
          });
        })
        .catch(() => {
          setVideoAvailable(false);
          setVideoState(false);
          previousCameraStateRef.current = false;
          setRoomJoinError("Camera unavailable or permission denied. You can still join with audio only.");
        });
    }
    const audioTrack = window.localStream?.getAudioTracks()[0];
    socketRef.current?.emit("media-status", {
      videoEnabled: !!(cameraTrack && cameraTrack.enabled),
      audioEnabled: !!(audioTrack && audioTrack.enabled),
      screenSharing: !!screen,
    });
  };
  let handleAudio = () => {
    const next = !audio;
    setAudioState(next);
    const audioTrack = window.localStream?.getAudioTracks()[0];
    if (audioTrack) {
      audioTrack.enabled = next && audioAvailable;
      setAudioState(audioTrack.enabled);
      publishTrackToPeers("audio", audioTrack.enabled ? audioTrack : null);
    }
    const cameraTrack = cameraTrackRef.current;
    socketRef.current?.emit("media-status", {
      videoEnabled: !!(cameraTrack && cameraTrack.enabled),
      audioEnabled: !!(audioTrack && audioTrack.enabled),
      screenSharing: !!screen,
    });
  };

  useEffect(() => {
    if (screen === true) {
      getDislayMedia();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);
  let handleScreen = () => {
    if (screen) {
      stopScreenShare(false);
    } else {
      setScreen(true);
    }
  };

  let handleEndCall = () => {
    if (exitHandledRef.current) return;
    exitHandledRef.current = true;
    try {
      window.localStream?.getTracks().forEach((track) => track.stop());
    } catch (e) { }
    try {
      cameraTrackRef.current?.stop();
    } catch (e) { }
    try {
      screenTrackRef.current?.stop();
    } catch (e) { }
    closeAllPeers();
    // Leave only this participant; never emit "end-room".
    if (socketRef.current) socketRef.current.disconnect();
    clearGuestSession(roomCode);
    navigateAfterMeeting();
  };

  const addMessage = (data, sender, socketIdSender, messageId, timestamp) => {
    const id = String(messageId || `${socketIdSender || "unknown"}:${timestamp || Date.now()}:${String(data).slice(0, 32)}`);
    if (seenMessageIdsRef.current.has(id)) return;
    seenMessageIdsRef.current.add(id);

    setMessages((prevMessages) => {
      if (prevMessages.some((item) => item.id === id)) return prevMessages;
      return [
        ...prevMessages,
        {
          id,
          sender: String(sender || "Guest"),
          data: String(data || ""),
          timestamp: timestamp || Date.now(),
          socketIdSender,
        },
      ];
    });

    if (socketIdSender !== socketIdRef.current && !showModalRef.current) {
      setNewMessages((count) => count + 1);
    }
  };

  let sendMessage = () => {
    const text = typeof message === "string" ? message.trim() : "";
    if (!text || !socketRef.current) return;
    const messageId = `${socketRef.current.id || "socket"}:${Date.now()}:${Math.random().toString(36).slice(2)}`;
    socketRef.current.emit("chat-message", text, username, messageId);
    setMessage("");
  };

  const handleMessageKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const inviteLink = getMeetingInvitationUrl(roomCode);
  const isHost = roomRole === "host";

  const toggleChat = () => {
    setModal((wasOpen) => {
      const next = !wasOpen;
      if (next) {
        setNewMessages(0);
        if (isCompactViewport()) setShowControlsPanel(false);
      }
      return next;
    });
  };

  const toggleControlsPanel = () => {
    setShowControlsPanel((wasOpen) => {
      const next = !wasOpen;
      if (next && isCompactViewport()) setModal(false);
      return next;
    });
  };

  const copyInviteLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setInviteCopied(true);
      setTimeout(() => setInviteCopied(false), 2000);
    } catch {
      setInviteCopied(false);
    }
  };

  const confirmGuestIdentity = async () => {
    setRoomJoinError("");
    setRoomNotice("");
    const name = (authProfileName || username || "").trim();
    if (name.length < 2) {
      setRoomJoinError("Please enter your display name (at least 2 characters).");
      return;
    }
    setBusyConnect(true);
    try {
      let session = guestSession;
      if (!session || session.meetingCode !== roomCode || !isGuestSessionValid(session, roomCode)) {
        const data = await joinMeetingAsGuest(roomCode, name, lobbyPasscode.trim(), authToken());
        session = {
          meetingCode: data.meetingCode,
          guestToken: data.guestToken,
          displayName: data.displayName,
          role: data.role || "guest",
          expiresAt: data.expiresAt,
        };
        setGuestSession(roomCode, session);
        setGuestSessionState(session);
      }
      activeSessionRef.current = session;
      setRoomRole(session.role || "guest");
      setAskForUsername(false);
      getMedia();
    } catch (err) {
      const status = err?.response?.status;
      if (status === 410) setRoomJoinError("This meeting has expired. Ask the host to start a new one.");
      else if (status === 401) setRoomJoinError("Incorrect meeting passcode. Please try again.");
      else if (status === 404) setRoomJoinError("This meeting is no longer active.");
      else setRoomJoinError(err?.response?.data?.message || "Invalid or expired meeting.");
    } finally {
      setBusyConnect(false);
    }
  };

  const approveGuest = (targetSocketId) => {
    if (!isHost || !socketRef.current) return;
    socketRef.current.emit("host-approve-guest", { targetSocketId }, (res) => {
      if (res && !res.ok) setRoomNotice(res.message || "Could not admit guest.");
    });
  };

  const denyGuest = (targetSocketId) => {
    if (!isHost || !socketRef.current) return;
    socketRef.current.emit("host-deny-guest", { targetSocketId }, (res) => {
      if (res && !res.ok) setRoomNotice(res.message || "Could not decline guest.");
    });
  };

  const removeParticipant = (targetSocketId) => {
    if (!isHost || !socketRef.current) return;
    socketRef.current.emit("host-remove-participant", { roomCode, targetSocketId }, (res) => {
      if (res && !res.ok) setRoomNotice(res.message || "Could not remove participant.");
    });
  };

  const endMeetingForAll = () => {
    if (!isHost || !socketRef.current || endingMeetingRef.current || exitHandledRef.current) return;
    endingMeetingRef.current = true;
    let settled = false;
    const finish = (res) => {
      if (settled) return;
      settled = true;
      if (res && !res.ok && !/has ended|already ended/i.test(res.message || "")) {
        endingMeetingRef.current = false;
        setRoomNotice(res.message || "Could not end this meeting.");
        return;
      }
      leaveMeetingScreen("You ended this meeting.");
    };
    socketRef.current.emit("end-room", { roomCode }, finish);
    window.setTimeout(() => finish({ ok: true }), 2000);
  };

  let connect = () => {
    if (guestSession && guestSession.role === "host" && isGuestSessionValid(guestSession, roomCode)) {
      activeSessionRef.current = guestSession;
      setRoomRole("host");
      setAskForUsername(false);
      getMedia();
    } else {
      confirmGuestIdentity();
    }
  };

  return (
    <div>
      {askForUsername === true ? (
        <div
          style={{
            minHeight: "100dvh",
            width: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#F8FAFC",
            padding: "calc(20px + var(--safe-top, 0px)) 16px calc(20px + var(--safe-bottom, 0px))",
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "440px",
              background: "#ffffff",
              padding: "clamp(20px, 5vw, 32px)",
              borderRadius: "18px",
              border: "1px solid #E2E8F0",
              boxShadow: "0px 10px 30px rgba(15,23,42,0.08)",
              textAlign: "center",
            }}
          >
            <h2
              style={{
                marginBottom: "8px",
                color: "#111827",
                fontWeight: 700,
                fontSize: "1.5rem",
              }}
            >
              Welcome to Meetify Lobby
            </h2>

            <p style={{ color: "#475569", marginBottom: "18px", fontSize: "0.95rem" }}>
              {authProfileName
                ? "Before joining, check your camera and microphone."
                : "Before joining, check your camera and microphone and enter your name"}
            </p>

            <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "8px", marginBottom: "18px", flexWrap: "wrap" }}>
              <span style={{ fontSize: "0.84rem", color: "#64748B" }}>Meeting code:</span>
              <strong style={{ fontSize: "0.9rem", color: "#111827", letterSpacing: "0.04em" }}>{roomCode}</strong>
              {guestSession?.role === "host" ? (
                <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "#1D4ED8", background: "#EFF6FF", border: "1px solid #DBEAFE", borderRadius: "999px", padding: "2px 10px" }}>
                  Host
                </span>
              ) : null}
            </div>

            {roomNotice ? (
              <p style={{ color: /waiting room/i.test(roomNotice) ? "#1D4ED8" : "#B91C1C", fontSize: "0.9rem", marginBottom: "14px" }}>{roomNotice}</p>
            ) : null}
            {roomJoinError ? <p style={{ color: "#B91C1C", fontSize: "0.9rem", marginBottom: "14px" }} role="alert">{roomJoinError}</p> : null}

            {authProfileName ? (
              <div style={{ fontSize: "0.92rem", color: "#334155", marginBottom: "18px" }}>
                {guestSession?.role === "host" ? "Hosting as " : "Joining as "}
                <strong>{authProfileName}</strong>
              </div>
            ) : (
              <TextField
                label="Display name"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                variant="outlined"
                fullWidth
                inputProps={{ maxLength: 60 }}
                sx={{
                  mb: 2,
                  background: "#F8FAFC",
                  borderRadius: "8px",
                  "& .MuiOutlinedInput-root.Mui-focused fieldset": {
                    borderColor: "#2563EB",
                  },
                  "& .MuiInputLabel-root.Mui-focused": {
                    color: "#2563EB",
                  },
                }}
              />
            )}

            {roomInfo.requiresPasscode && (!guestSession || !isGuestSessionValid(guestSession, roomCode)) ? (
              <TextField
                label="Meeting passcode"
                type="password"
                value={lobbyPasscode}
                onChange={(e) => setLobbyPasscode(e.target.value)}
                variant="outlined"
                fullWidth
                inputProps={{ maxLength: 32 }}
                sx={{
                  mb: 2,
                  background: "#F8FAFC",
                  borderRadius: "8px",
                  "& .MuiOutlinedInput-root.Mui-focused fieldset": { borderColor: "#2563EB" },
                  "& .MuiInputLabel-root.Mui-focused": { color: "#2563EB" },
                }}
              />
            ) : null}

            <div style={{ display: "flex", gap: "10px", justifyContent: "center", marginBottom: "18px", flexWrap: "wrap" }}>
              <Button
                variant={video ? "contained" : "outlined"}
                size="small"
                onClick={async () => {
                  if (!videoAvailable) {
                    try {
                      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
                      const track = stream.getVideoTracks()[0] || null;
                      if (!track) throw new Error("No video track");
                      cameraTrackRef.current = track;
                      track.enabled = true;
                      previousCameraStateRef.current = true;
                      setVideoAvailable(true);
                      setVideoState(true);
                      const existingAudio = window.localStream?.getAudioTracks() || [];
                      if (existingAudio[0] && existingAudio[0].readyState === "live") {
                        setMediaIssue((current) => current?.type === "permission" ? null : current);
                      }
                      window.localStream = new MediaStream([track, ...existingAudio]);
                      if (localVideoref.current) {
                        localVideoref.current.srcObject = window.localStream;
                        localVideoref.current.play().catch(() => {});
                      }
                    } catch {
                      setVideoAvailable(false);
                      setVideoState(false);
                      setRoomJoinError("Camera unavailable or permission denied. You can still join with audio only.");
                    }
                  } else {
                    setVideoState((enabled) => {
                      const next = !enabled;
                      const track = cameraTrackRef.current;
                      if (track) track.enabled = next;
                      previousCameraStateRef.current = next;
                      return next;
                    });
                  }
                }}
                startIcon={video ? <VideocamIcon fontSize="small" /> : <VideocamOffIcon fontSize="small" />}
                sx={{ borderRadius: "8px", minHeight: 44, flex: { xs: "1 1 140px", sm: "0 1 auto" } }}
              >
                {video ? "Camera on" : "Camera off"}
              </Button>
              <Button
                variant={audio ? "contained" : "outlined"}
                size="small"
                onClick={() => setAudioState((enabled) => {
                  const next = !enabled;
                  const track = window.localStream?.getAudioTracks()[0];
                  if (track) track.enabled = next && audioAvailable;
                  return !!(track && track.enabled);
                })}
                startIcon={audio ? <MicIcon fontSize="small" /> : <MicOffIcon fontSize="small" />}
                sx={{ borderRadius: "8px", minHeight: 44, flex: { xs: "1 1 140px", sm: "0 1 auto" } }}
              >
                {audio ? "Mic on" : "Mic off"}
              </Button>
            </div>

            {/* Video Preview */}
            <div
              style={{
                width: "100%",
                height: "clamp(190px, 32dvh, 230px)",
                background: "#0F172A",
                borderRadius: "12px",
                overflow: "hidden",
                marginBottom: "20px",
                border: "1px solid #E2E8F0",
              }}
            >
              <video
                ref={(element) => {
                  localVideoref.current = element;
                  if (element && window.localStream) {
                    element.srcObject = window.localStream;
                    element.play().catch(() => {});
                  }
                }}
                autoPlay
                muted
                playsInline
                onLoadedMetadata={(event) => {
                  event.currentTarget.play().catch(() => {});
                }}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                }}
              ></video>
            </div>

            {guestSession?.role === "host" ? (
              <div style={{ textAlign: "left", background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: "10px", padding: "12px 14px", marginBottom: "18px" }}>
                <div style={{ fontSize: "0.8rem", fontWeight: 600, color: "#334155", marginBottom: "6px" }}>
                  Share this invitation link
                </div>
                <div style={{ fontSize: "0.78rem", color: "#64748B", wordBreak: "break-all", marginBottom: "10px" }}>
                  {inviteLink}
                </div>
                <button type="button" className="btn-secondary" style={{ padding: "7px 12px", fontSize: "0.82rem" }} onClick={copyInviteLink}>
                  {inviteCopied ? "Copied" : "Copy link"}
                </button>
              </div>
            ) : null}

            <Button
              variant="contained"
              fullWidth
              disabled={busyConnect}
              sx={{
                background: "#2563EB",
                color: "#ffffff",
                minHeight: 48,
                paddingY: "10px",
                borderRadius: "8px",
                fontSize: "1rem",
                fontWeight: 600,
                "&:hover": {
                  background: "#1D4ED8",
                },
              }}
              onClick={connect}
            >
              {busyConnect
                ? "Checking meeting..."
                : guestSession?.role === "host"
                  ? "Enter Meeting"
                  : "Join Meeting"}
            </Button>
          </div>
        </div>
      ) : (
        <div className={styles.meetVideoContainer}>
          <MeetingHeader
            roomCode={roomCode}
            participantCount={roomParticipants.length}
            duration={duration}
            connectionStatus={connectionStatus}
            mediaStatus={mediaStatus}
          />
          <div className={styles.meetingBody}>
            <div className={styles.stageArea}>
              {audioBlocked ? (
                <div className={styles.audioUnlockBar} role="alert">
                  <span>Your browser paused remote audio or video. Tap to enable sound.</span>
                  <button type="button" onClick={enableRemoteAudio}>Enable audio</button>
                </div>
              ) : null}
              {mediaIssue ? (
                <div className={styles.noticeBanner} role={mediaIssue.type === "permission" ? "alert" : "status"}>
                  {mediaIssue.message}
                </div>
              ) : null}
              {roomNotice || roomJoinError ? (
                <div className={styles.noticeBanner} role="status">{roomNotice || roomJoinError}</div>
              ) : null}

              <div className={`${styles.conferenceView}${screen === true ? ` ${styles.screenShareActive}` : ""} ${styles[`grid${Math.min(roomParticipants.length, 6)}`] || ""}`}>
                {screen === true ? (
                  <VideoTile
                    name={username || guestSession?.displayName || "You"}
                    isSelf
                    isHost={isHost}
                    micOn={!!(audio && audioAvailable)}
                    videoEnabled={!!(video && videoAvailable)}
                    speaking={activeSpeakers.has("self")}
                    sharing
                    className={styles.sharingTile}
                    videoRef={(element) => {
                      localVideoref.current = element;
                      if (element && window.localStream) {
                        element.srcObject = window.localStream;
                        element.play().catch(() => {});
                      }
                    }}
                  />
                ) : null}

                {videos.map((videoItem) => {
                  const participant = roomParticipants.find((p) => p.socketId === videoItem.socketId);
                  return (
                    <VideoTile
                      key={videoItem.socketId}
                      name={participant?.name || "Participant"}
                      stream={videoItem.stream}
                      isHost={participant?.role === "host"}
                      micOn={participant?.micEnabled !== undefined ? !!participant.micEnabled : streamHasEnabledAudio(videoItem.stream)}
                      videoEnabled={videoItem.videoEnabled !== undefined ? !!videoItem.videoEnabled : undefined}
                      speaking={activeSpeakers.has(videoItem.socketId)}
                      videoRef={(ref) => {
                        if (ref) {
                          ref.dataset.socket = videoItem.socketId;
                          if (ref.srcObject !== videoItem.stream) {
                            ref.srcObject = videoItem.stream;
                          }
                          ref.onloadedmetadata = () => playRemoteVideos();
                          if (ref.srcObject !== videoItem.stream) {
                            ref.srcObject = videoItem.stream;
                            playRemoteVideos();
                          }
                        }
                      }}
                    />
                  );
                })}

                {screen !== true ? (
                  <VideoTile
                    name={username || guestSession?.displayName || "You"}
                    isSelf
                    isHost={isHost}
                    micOn={!!(audio && audioAvailable)}
                    videoEnabled={!!(video && videoAvailable)}
                    speaking={activeSpeakers.has("self")}
                    videoRef={(element) => {
                      localVideoref.current = element;
                      if (element && window.localStream) {
                        element.srcObject = window.localStream;
                        element.play().catch(() => {});
                      }
                    }}
                  />
                ) : null}
              </div>

              <MeetingToolbar
                audio={!!(audio && audioAvailable)}
                video={!!(video && videoAvailable)}
                screen={!!screen}
                screenAvailable={screenAvailable === true}
                chatOpen={showModal}
                participantsOpen={showControlsPanel}
                newMessages={newMessages}
                waitingCount={waitingList.length}
                onAudio={handleAudio}
                onVideo={handleVideo}
                onScreen={handleScreen}
                onChat={toggleChat}
                onParticipants={toggleControlsPanel}
                onLeave={handleEndCall}
              />
            </div>

            {(showControlsPanel && (isHost || roomParticipants.length > 1 || waitingList.length > 0)) ? (
              <ParticipantsPanel
                isHost={isHost}
                participants={roomParticipants}
                waitingList={waitingList}
                selfSocketId={socketIdRef.current}
                selfName={username || guestSession?.displayName || "You"}
                selfAudioOn={!!(audio && audioAvailable)}
                selfVideoOn={!!(video && videoAvailable)}
                videos={videos}
                inviteLink={inviteLink}
                inviteCopied={inviteCopied}
                onCopyLink={copyInviteLink}
                onEndMeeting={endMeetingForAll}
                onRemoveParticipant={removeParticipant}
                onApproveGuest={approveGuest}
                onDenyGuest={denyGuest}
                onClose={toggleControlsPanel}
                showOverlay={compactViewport}
              />
            ) : null}
          {showModal ? (
            <ChatPanel
              messages={messages}
              message={message}
              username={username}
              onMessageChange={setMessage}
              onSend={sendMessage}
              onKeyDown={handleMessageKeyDown}
              onClose={toggleChat}
              showOverlay={compactViewport}
            />
          ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
