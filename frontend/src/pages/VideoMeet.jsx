import React, { useEffect, useRef, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import { Link } from "react-router-dom";
import io from "socket.io-client";
import {
  getGuestSession,
  setGuestSession,
  clearGuestSession,
  getMeetingInfo,
  joinMeetingAsGuest,
  isGuestSessionValid,
} from "../utils/guestMeeting";
import { Badge, IconButton, TextField } from "@mui/material";
import { Button } from "@mui/material";
import VideocamIcon from "@mui/icons-material/Videocam";
import VideocamOffIcon from "@mui/icons-material/VideocamOff";
import styles from "../styles/videoComponent.module.css";
import CallEndIcon from "@mui/icons-material/CallEnd";
import MicIcon from "@mui/icons-material/Mic";
import MicOffIcon from "@mui/icons-material/MicOff";
import ScreenShareIcon from "@mui/icons-material/ScreenShare";
import StopScreenShareIcon from "@mui/icons-material/StopScreenShare";
import ChatIcon from "@mui/icons-material/Chat";
import PeopleOutlineIcon from "@mui/icons-material/PeopleOutline";
import CloseIcon from "@mui/icons-material/Close";
import server from '../environment';

const server_url = server;

var connections = {};

const peerConfigConnections = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
};

export default function VideoMeetComponent() {
  const { url } = useParams();
  const location = useLocation();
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
  const [roomInfo, setRoomInfo] = useState({ isGuestRoom: false, requiresPasscode: false, waitingRoomEnabled: false });
  const [roomNotice, setRoomNotice] = useState("");
  const [roomJoinError, setRoomJoinError] = useState("");
  const [roomFatalError, setRoomFatalError] = useState("");
  const [inviteCopied, setInviteCopied] = useState(false);
  const [busyConnect, setBusyConnect] = useState(false);
  const [lobbyPasscode, setLobbyPasscode] = useState("");
  var socketRef = useRef();
  let socketIdRef = useRef();

  let localVideoref = useRef();

  let [videoAvailable, setVideoAvailable] = useState(true);

  let [audioAvailable, setAudioAvailable] = useState(true);

  let [video, setVideo] = useState(true);

  let [audio, setAudio] = useState(true);

  let [screen, setScreen] = useState();

  const isCompactViewport = () => typeof window !== "undefined" && window.innerWidth <= 768;
  const [compactViewport, setCompactViewport] = useState(isCompactViewport);
  let [showModal, setModal] = useState(false);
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

  let [newMessages, setNewMessages] = useState(1);

  let [askForUsername, setAskForUsername] = useState(true);

  let [username, setUsername] = useState(guestSession?.displayName || "");

  const videoRef = useRef([]);

  let [videos, setVideos] = useState([]);

  // TODO
  // if(isChrome() === false) {

  // }

  useEffect(() => {
    const chatDisplay = document.querySelector(`.${styles.chattingDisplay}`);
    if (chatDisplay) {
      chatDisplay.scrollTop = chatDisplay.scrollHeight;
    }
  }, [messages]);


  useEffect(() => {
    getPermissions();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Validate the meeting link before showing the pre-join screen.
  useEffect(() => {
    let cancelled = false;
    if (!roomCode) return undefined;
    getMeetingInfo(roomCode)
      .then((info) => {
        if (!cancelled) setRoomInfo(info || {});
      })
      .catch((err) => {
        if (cancelled) return;
        const status = err?.response?.status;
        const msg = status === 410
          ? "This meeting has expired. Ask the host to start a new one."
          : status === 404
            ? "We could not find an active meeting with this code."
            : "";
        if (msg) setRoomFatalError(msg);
      });
    return () => { cancelled = true; };
  }, [roomCode]);

  let getDislayMedia = () => {
    if (screen) {
      if (navigator.mediaDevices.getDisplayMedia) {
        navigator.mediaDevices
          .getDisplayMedia({ video: true, audio: true })
          .then(getDislayMediaSuccess)
          .then((stream) => { })
          .catch((e) => console.log(e));
      }
    }
  };

  const getPermissions = async () => {
    try {
      let videoOk = false;
      let audioOk = false;
      try {
        videoOk = !!(await navigator.mediaDevices.getUserMedia({ video: true }));
      } catch {
        videoOk = false;
      }
      setVideoAvailable(videoOk);
      try {
        audioOk = !!(await navigator.mediaDevices.getUserMedia({ audio: true }));
      } catch {
        audioOk = false;
      }
      setAudioAvailable(audioOk);
      setScreenAvailable(!!navigator.mediaDevices.getDisplayMedia);

      if (videoOk || audioOk) {
        const userMediaStream = await navigator.mediaDevices.getUserMedia({
          video: videoOk,
          audio: audioOk,
        });
        if (userMediaStream) {
          window.localStream = userMediaStream;
          if (localVideoref.current) {
            localVideoref.current.srcObject = userMediaStream;
          }
        }
      }
    } catch (error) {
      console.log(error);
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

  let getMedia = () => {
    setVideo(!!(video && videoAvailable));
    setAudio(!!(audio && audioAvailable));
    connectToSocketServer();
  };

  let getUserMediaSuccess = (stream) => {
    try {
      window.localStream.getTracks().forEach((track) => track.stop());
    } catch (e) {
      console.log(e);
    }

    window.localStream = stream;
    localVideoref.current.srcObject = stream;

    for (let id in connections) {
      if (id === socketIdRef.current) continue;

      connections[id].addStream(window.localStream);

      connections[id].createOffer().then((description) => {
        console.log(description);
        connections[id]
          .setLocalDescription(description)
          .then(() => {
            socketRef.current.emit(
              "signal",
              id,
              JSON.stringify({ sdp: connections[id].localDescription })
            );
          })
          .catch((e) => console.log(e));
      });
    }

    stream.getTracks().forEach(
      (track) =>
      (track.onended = () => {
        setVideo(false);
        setAudio(false);

        try {
          let tracks = localVideoref.current.srcObject.getTracks();
          tracks.forEach((track) => track.stop());
        } catch (e) {
          console.log(e);
        }

        let blackSilence = (...args) =>
          new MediaStream([black(...args), silence()]);
        window.localStream = blackSilence();
        localVideoref.current.srcObject = window.localStream;

        for (let id in connections) {
          connections[id].addStream(window.localStream);

          connections[id].createOffer().then((description) => {
            connections[id]
              .setLocalDescription(description)
              .then(() => {
                socketRef.current.emit(
                  "signal",
                  id,
                  JSON.stringify({ sdp: connections[id].localDescription })
                );
              })
              .catch((e) => console.log(e));
          });
        }
      })
    );
  };

  let getUserMedia = () => {
    if ((video && videoAvailable) || (audio && audioAvailable)) {
      navigator.mediaDevices
        .getUserMedia({ video: !!(video && videoAvailable), audio: !!(audio && audioAvailable) })
        .then(getUserMediaSuccess)
        .then((stream) => { })
        .catch((e) => console.log(e));
    } else {
      try {
        let tracks = localVideoref.current.srcObject.getTracks();
        tracks.forEach((track) => track.stop());
      } catch (e) { }
    }
  };

  let getDislayMediaSuccess = (stream) => {
    console.log("HERE");
    try {
      window.localStream.getTracks().forEach((track) => track.stop());
    } catch (e) {
      console.log(e);
    }

    window.localStream = stream;
    localVideoref.current.srcObject = stream;

    for (let id in connections) {
      if (id === socketIdRef.current) continue;

      connections[id].addStream(window.localStream);

      connections[id].createOffer().then((description) => {
        connections[id]
          .setLocalDescription(description)
          .then(() => {
            socketRef.current.emit(
              "signal",
              id,
              JSON.stringify({ sdp: connections[id].localDescription })
            );
          })
          .catch((e) => console.log(e));
      });
    }

    stream.getTracks().forEach(
      (track) =>
      (track.onended = () => {
        setScreen(false);

        try {
          let tracks = localVideoref.current.srcObject.getTracks();
          tracks.forEach((track) => track.stop());
        } catch (e) {
          console.log(e);
        }

        let blackSilence = (...args) =>
          new MediaStream([black(...args), silence()]);
        window.localStream = blackSilence();
        localVideoref.current.srcObject = window.localStream;

        getUserMedia();
      })
    );
  };

  let gotMessageFromServer = (fromId, message) => {
    var signal = JSON.parse(message);

    if (fromId !== socketIdRef.current) {
      if (signal.sdp) {
        connections[fromId]
          .setRemoteDescription(new RTCSessionDescription(signal.sdp))
          .then(() => {
            if (signal.sdp.type === "offer") {
              connections[fromId]
                .createAnswer()
                .then((description) => {
                  connections[fromId]
                    .setLocalDescription(description)
                    .then(() => {
                      socketRef.current.emit(
                        "signal",
                        fromId,
                        JSON.stringify({
                          sdp: connections[fromId].localDescription,
                        })
                      );
                    })
                    .catch((e) => console.log(e));
                })
                .catch((e) => console.log(e));
            }
          })
          .catch((e) => console.log(e));
      }

      if (signal.ice) {
        connections[fromId]
          .addIceCandidate(new RTCIceCandidate(signal.ice))
          .catch((e) => console.log(e));
      }
    }
  };

  const stopLocalMedia = () => {
    try {
      window.localStream?.getTracks().forEach((track) => track.stop());
    } catch (e) {
      console.log(e);
    }
  };

  const leaveMeetingScreen = (notice) => {
    stopLocalMedia();
    clearGuestSession(roomCode);
    activeSessionRef.current = null;
    setGuestSessionState(null);
    setRoomParticipants([]);
    setWaitingList([]);
    setRoomRole("guest");
    setRoomNotice(notice);
    setAskForUsername(true);
    if (socketRef.current) socketRef.current.disconnect();
  };

  let connectToSocketServer = () => {
    socketRef.current = io(server_url, {
      transports: ["websocket", "polling"],
    });

    socketRef.current.on("signal", gotMessageFromServer);

    socketRef.current.on("connect", () => {
      socketIdRef.current = socketRef.current.id;
      const session = activeSessionRef.current;

      if (session && isGuestSessionValid(session, roomCode)) {
        socketRef.current.emit(
          "join-room",
          {
            roomCode,
            name: session.displayName || "Guest",
            guestToken: session.guestToken,
          },
          (res) => {
            if (res && res.ok) {
              setRoomRole(res.role || "guest");
              setRoomJoinError("");
            } else {
              setRoomJoinError(res?.message || "Unable to join this meeting.");
              const expired = /expired|invalid|no longer active/i.test(res?.message || "");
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

    socketRef.current.on("waiting-list", (data) => {
      setWaitingList(data.waiting || []);
    });

    socketRef.current.on("room-error", (data) => {
      setRoomNotice(data?.message || "Unable to join this meeting.");
      leaveMeetingScreen(data?.message || "Unable to join this meeting.");
    });

    socketRef.current.on("waiting-room", () => {
      setRoomNotice("You are in the waiting room. The host will admit you shortly.");
    });

    socketRef.current.on("waiting-room-approved", () => {
      setRoomNotice("");
      setRoomRole("guest");
    });

    socketRef.current.on("waiting-room-denied", () => {
      leaveMeetingScreen("The host declined your request to join this meeting.");
    });

    socketRef.current.on("removed-by-host", () => {
      leaveMeetingScreen("The host removed you from the meeting.");
    });

    socketRef.current.on("room-ended", () => {
      leaveMeetingScreen("This meeting has ended.");
    });

    socketRef.current.on("chat-message", addMessage);

    socketRef.current.on("user-left", (id) => {
      setVideos((videos) => videos.filter((video) => video.socketId !== id));
    });

      socketRef.current.on("user-joined", (id, clients) => {
        clients.forEach((socketListId) => {
          connections[socketListId] = new RTCPeerConnection(
            peerConfigConnections
          );
          // Wait for their ice candidate
          connections[socketListId].onicecandidate = function (event) {
            if (event.candidate != null) {
              socketRef.current.emit(
                "signal",
                socketListId,
                JSON.stringify({ ice: event.candidate })
              );
            }
          };

          // Wait for their video stream
          connections[socketListId].onaddstream = (event) => {
            console.log("BEFORE:", videoRef.current);
            console.log("FINDING ID: ", socketListId);

            let videoExists = videoRef.current.find(
              (video) => video.socketId === socketListId
            );

            if (videoExists) {
              console.log("FOUND EXISTING");

              // Update the stream of the existing video
              setVideos((videos) => {
                const updatedVideos = videos.map((video) =>
                  video.socketId === socketListId
                    ? { ...video, stream: event.stream }
                    : video
                );
                videoRef.current = updatedVideos;
                return updatedVideos;
              });
            } else {
              // Create a new video
              console.log("CREATING NEW");
              let newVideo = {
                socketId: socketListId,
                stream: event.stream,
                autoplay: true,
                playsinline: true,
              };

              setVideos((videos) => {
                const updatedVideos = [...videos, newVideo];
                videoRef.current = updatedVideos;
                return updatedVideos;
              });
            }
          };

          // Add the local video stream
          if (window.localStream !== undefined && window.localStream !== null) {
            connections[socketListId].addStream(window.localStream);
          } else {
            let blackSilence = (...args) =>
              new MediaStream([black(...args), silence()]);
            window.localStream = blackSilence();
            connections[socketListId].addStream(window.localStream);
          }
        });

        if (id === socketIdRef.current) {
          for (let id2 in connections) {
            if (id2 === socketIdRef.current) continue;

            try {
              connections[id2].addStream(window.localStream);
            } catch (e) { }

            connections[id2].createOffer().then((description) => {
              connections[id2]
                .setLocalDescription(description)
                .then(() => {
                  socketRef.current.emit(
                    "signal",
                    id2,
                    JSON.stringify({ sdp: connections[id2].localDescription })
                  );
                })
                .catch((e) => console.log(e));
            });
          }
        }
      });
  };

  let silence = () => {
    let ctx = new AudioContext();
    let oscillator = ctx.createOscillator();
    let dst = oscillator.connect(ctx.createMediaStreamDestination());
    oscillator.start();
    ctx.resume();
    return Object.assign(dst.stream.getAudioTracks()[0], { enabled: false });
  };
  let black = ({ width = 640, height = 480 } = {}) => {
    let canvas = Object.assign(document.createElement("canvas"), {
      width,
      height,
    });
    canvas.getContext("2d").fillRect(0, 0, width, height);
    let stream = canvas.captureStream();
    return Object.assign(stream.getVideoTracks()[0], { enabled: false });
  };

  let handleVideo = () => {
    setVideo(!video);
    // getUserMedia();
  };
  let handleAudio = () => {
    setAudio(!audio);
    // getUserMedia();
  };

  useEffect(() => {
    if (screen !== undefined) {
      getDislayMedia();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);
  let handleScreen = () => {
    setScreen(!screen);
  };

  let handleEndCall = () => {
    try {
      let tracks = localVideoref.current.srcObject.getTracks();
      tracks.forEach((track) => track.stop());
    } catch (e) { }
    window.location.href = "/";
  };

  const addMessage = (data, sender, socketIdSender) => {
    setMessages((prevMessages) => [
      ...prevMessages,
      { sender: sender, data: data },
    ]);
    if (socketIdSender !== socketIdRef.current) {
      setNewMessages((prevNewMessages) => prevNewMessages + 1);
    }
  };

  let sendMessage = () => {
    const text = typeof message === "string" ? message.trim() : "";
    if (!text || !socketRef.current) return;
    socketRef.current.emit("chat-message", text, username);
    setMessage("");
  };

  const handleMessageKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const inviteLink = `${window.location.origin}/${roomCode}`;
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
    const name = (username || "").trim();
    if (name.length < 2) {
      setRoomJoinError("Please enter your display name (at least 2 characters).");
      return;
    }
    setBusyConnect(true);
    try {
      let session = guestSession;
      if (!session || session.meetingCode !== roomCode || !isGuestSessionValid(session, roomCode)) {
        const data = await joinMeetingAsGuest(roomCode, name, lobbyPasscode.trim());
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
    if (!isHost || !socketRef.current) return;
    socketRef.current.emit("end-room", { roomCode }, () => {
      window.location.href = "/";
    });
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
              Before joining, check your camera and microphone and enter your name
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

            {roomFatalError ? (
              <div role="alert" style={{ color: "#B91C1C", background: "#FEF2F2", border: "1px solid #FECACA", borderRadius: "10px", padding: "12px", fontSize: "0.9rem", marginBottom: "16px" }}>
                {roomFatalError}
                <div style={{ marginTop: "10px" }}>
                  <Link to="/" style={{ color: "#2563EB", fontWeight: 600 }}>Back to home</Link>
                </div>
              </div>
            ) : null}
            {roomNotice ? (
              <p style={{ color: /waiting room/i.test(roomNotice) ? "#1D4ED8" : "#B91C1C", fontSize: "0.9rem", marginBottom: "14px" }}>{roomNotice}</p>
            ) : null}
            {roomJoinError ? <p style={{ color: "#B91C1C", fontSize: "0.9rem", marginBottom: "14px" }} role="alert">{roomJoinError}</p> : null}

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
                onClick={() => setVideo((v) => !v)}
                startIcon={video ? <VideocamIcon fontSize="small" /> : <VideocamOffIcon fontSize="small" />}
                sx={{ borderRadius: "8px", minHeight: 44, flex: { xs: "1 1 140px", sm: "0 1 auto" } }}
              >
                {video ? "Camera on" : "Camera off"}
              </Button>
              <Button
                variant={audio ? "contained" : "outlined"}
                size="small"
                onClick={() => setAudio((a) => !a)}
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
                ref={localVideoref}
                autoPlay
                muted
                playsInline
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
              disabled={busyConnect || !!roomFatalError}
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
        <div className={`${styles.meetVideoContainer}${screen === true ? ` ${styles.screenShareActive}` : ""}`}>
          {(showControlsPanel && (isHost || roomParticipants.length > 1 || waitingList.length > 0)) ? (
            <div className={`${styles.meetingPanel}${showModal && !compactViewport ? ` ${styles.withChat}` : ""}`}>
              <div className={styles.meetingPanelHeader}>
                <div className={styles.meetingPanelTitle}>
                  {isHost ? "Host controls" : "Participants"} ({roomParticipants.length})
                </div>
                <IconButton
                  size="small"
                  onClick={toggleControlsPanel}
                  aria-label="Close participants panel"
                >
                  <CloseIcon fontSize="small" />
                </IconButton>
              </div>
              {isHost ? (
                <>
                  <div style={{ fontSize: "0.78rem", color: "#64748B", wordBreak: "break-all", margin: "8px 0" }}>
                    Invite link: {inviteLink}
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "12px" }}>
                    <button type="button" className="btn-primary" style={{ padding: "8px 12px", fontSize: "0.82rem", minHeight: 40 }} onClick={copyInviteLink}>
                      {inviteCopied ? "Copied" : "Copy link"}
                    </button>
                    <button type="button" className="btn-secondary" style={{ padding: "8px 12px", fontSize: "0.82rem", minHeight: 40 }} onClick={endMeetingForAll}>
                      End meeting
                    </button>
                  </div>
                </>
              ) : null}
              <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "190px", overflowY: "auto" }}>
                {roomParticipants.map((p) => (
                  <div key={p.socketId} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", fontSize: "0.84rem", color: "#334155" }}>
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {p.name || "Guest"}{p.role === "host" ? " \u00b7 Host" : ""}
                    </span>
                    {isHost && p.socketId !== socketIdRef.current ? (
                      <button type="button" onClick={() => removeParticipant(p.socketId)} style={{ border: "none", background: "none", color: "#B91C1C", fontWeight: 600, cursor: "pointer", fontSize: "0.8rem", padding: "4px" }}>
                        Remove
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
              {isHost && waitingList.length > 0 ? (
                <div style={{ marginTop: "12px", borderTop: "1px solid #E2E8F0", paddingTop: "10px" }}>
                  <div style={{ fontSize: "0.8rem", fontWeight: 700, color: "#111827", marginBottom: "8px" }}>
                    Waiting room ({waitingList.length})
                  </div>
                  {waitingList.map((w) => (
                    <div key={w.socketId} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", fontSize: "0.82rem", color: "#334155", marginBottom: "8px" }}>
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{w.name || "Guest"}</span>
                      <span style={{ display: "flex", gap: "6px", flexShrink: 0 }}>
                        <button type="button" onClick={() => approveGuest(w.socketId)} style={{ border: "none", background: "#EFF6FF", color: "#1D4ED8", fontWeight: 600, cursor: "pointer", fontSize: "0.78rem", borderRadius: "6px", padding: "6px 8px" }}>
                          Admit
                        </button>
                        <button type="button" onClick={() => denyGuest(w.socketId)} style={{ border: "none", background: "#FEF2F2", color: "#B91C1C", fontWeight: 600, cursor: "pointer", fontSize: "0.78rem", borderRadius: "6px", padding: "6px 8px" }}>
                          Deny
                        </button>
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
          {showModal ? (
            <div className={styles.chatRoom} role="dialog" aria-label="Meeting chat">
              <div className={styles.chatContainer}>
                <div className={styles.chatHeader}>
                  <h2>Chat</h2>
                  <IconButton size="small" onClick={toggleChat} aria-label="Close chat">
                    <CloseIcon fontSize="small" />
                  </IconButton>
                </div>
                <div className={styles.chattingDisplay}>
                  {messages.length ? (
                    messages.map((item, index) => (
                      <div
                        key={index}
                        style={{
                          display: "flex",
                          justifyContent:
                            item.sender === username ? "flex-end" : "flex-start",
                          marginBottom: "8px",
                        }}
                      >
                        <div
                          style={{
                            maxWidth: "80%",
                            padding: "10px 14px",
                            borderRadius:
                              item.sender === username
                                ? "16px 16px 0 16px"
                                : "16px 16px 16px 0",
                            background:
                              item.sender === username
                                ? "#2563EB"
                                : "#e3eaff",
                            color:
                              item.sender === username ? "white" : "#111827",
                            fontSize: "14px",
                            overflowWrap: "anywhere",
                            boxShadow: "0px 2px 6px rgba(0,0,0,0.05)",
                          }}
                        >
                          <p
                            style={{
                              fontSize: "11px",
                              margin: 0,
                              opacity: 0.7,
                              fontWeight: 600,
                            }}
                          >
                            {item.sender}
                          </p>
                          <p style={{ margin: "3px 0 0 0" }}>{item.data}</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p style={{ textAlign: "center", opacity: 0.6 }}>
                      No messages yet...
                    </p>
                  )}
                </div>

                <div className={styles.chattingArea}>
                  <TextField
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    onKeyDown={handleMessageKeyDown}
                    label="Type a message..."
                    fullWidth
                    size={compactViewport ? "small" : "medium"}
                    sx={{
                      background: "#ffffff",
                      borderRadius: "10px",
                      "& .MuiOutlinedInput-root": {
                        borderRadius: "10px",
                        fontSize: compactViewport ? "16px" : undefined,
                      },
                      "& .MuiOutlinedInput-root.Mui-focused fieldset": {
                        borderColor: "#2563EB",
                      },
                      "& .MuiInputLabel-root.Mui-focused": {
                        color: "#2563EB",
                      },
                    }}
                  />
                  <Button
                    variant="contained"
                    onClick={sendMessage}
                    sx={{
                      backgroundColor: "#2563EB",
                      ":hover": { backgroundColor: "#1D4ED8" },
                      borderRadius: "10px",
                      minWidth: 64,
                      minHeight: compactViewport ? 40 : 46,
                      px: compactViewport ? 1.5 : 2.5,
                      fontWeight: "600",
                      textTransform: "uppercase",
                      flexShrink: 0,
                    }}
                  >
                    Send
                  </Button>
                </div>
              </div>
            </div>
          ) : null}

          <div className={`${styles.buttonContainers}${showModal && !compactViewport ? ` ${styles.chatOpen}` : ""}`}>
            <IconButton onClick={handleVideo} style={{ color: "white" }} aria-label={video ? "Turn camera off" : "Turn camera on"} title={video ? "Camera off" : "Camera on"}>
              {video === true ? <VideocamIcon /> : <VideocamOffIcon />}
            </IconButton>
            <IconButton onClick={handleAudio} style={{ color: "white" }} aria-label={audio ? "Mute microphone" : "Unmute microphone"} title={audio ? "Mute" : "Unmute"}>
              {audio === true ? <MicIcon /> : <MicOffIcon />}
            </IconButton>

            {screenAvailable === true ? (
              <IconButton onClick={handleScreen} style={{ color: screen === true ? "#93C5FD" : "white" }} aria-label={screen === true ? "Stop screen sharing" : "Share screen"} title={screen === true ? "Stop sharing" : "Share screen"}>
                {screen === true ? (
                  <StopScreenShareIcon />
                ) : (
                  <ScreenShareIcon />
                )}
              </IconButton>
            ) : null}

            <Badge badgeContent={newMessages} max={999} color="secondary">
              <IconButton
                onClick={toggleChat}
                style={{ color: showModal ? "#93C5FD" : "white" }}
                aria-label="Toggle chat"
                title="Chat"
              >
                <ChatIcon />
              </IconButton>
            </Badge>

            <Badge badgeContent={waitingList.length || 0} max={99} color="error">
              <IconButton
                onClick={toggleControlsPanel}
                style={{ color: showControlsPanel ? "#93C5FD" : "white" }}
                aria-label="Toggle participants and host controls"
                title="Participants"
              >
                <PeopleOutlineIcon />
              </IconButton>
            </Badge>

            <IconButton onClick={handleEndCall} style={{ color: "#F87171", background: "rgba(239, 68, 68, 0.16)" }} aria-label="Leave meeting" title="Leave meeting">
              <CallEndIcon />
            </IconButton>
          </div>

          <div className={styles.selfViewWrap}>
            <video
              ref={localVideoref}
              autoPlay
              muted
              playsInline
            ></video>
            <span className={styles.videoTileLabel}>You{screen === true ? " · Sharing screen" : ""}</span>
          </div>

          <div className={styles.conferenceView}>
            {videos.map((video) => (
              <div className={styles.videoTile} key={video.socketId}>
                <video
                  data-socket={video.socketId}
                  ref={(ref) => {
                    if (ref && video.stream) {
                      ref.srcObject = video.stream;
                    }
                  }}
                  autoPlay
                  playsInline
                ></video>
                <span className={styles.videoTileLabel}>
                  {roomParticipants.find((p) => p.socketId === video.socketId)?.name || "Participant"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
