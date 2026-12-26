import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import VideoMeet from "../pages/VideoMeet";
import MeetingStatusPage, { MeetingLoading } from "./public/MeetingStatusPage";
import { getMeetingInfo } from "../utils/guestMeeting";

// Mirrors backend isValidRoomCode (guest.controller.js). This is only an early
// guard; actual existence is always verified by the backend.
const ROOM_CODE_PATTERN = /^[A-Za-z0-9_-]{3,64}$/;
const RESERVED_SEGMENTS = new Set([
  "api", "auth", "home", "history", "product", "features", "about", "contact",
  "assets", "static", "favicon.ico", "favicon.svg", "brand.svg", "brand-light.svg",
  "manifest.json", "robots.txt", "index.html",
]);

export default function MeetingRoute() {
  const { url } = useParams();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ status: "loading", info: null, message: "" });

  let roomCode = "";
  try {
    roomCode = decodeURIComponent(String(url || ""));
  } catch {
    roomCode = "";
  }

  useEffect(() => {
    if (!roomCode || RESERVED_SEGMENTS.has(roomCode.toLowerCase()) || !ROOM_CODE_PATTERN.test(roomCode)) {
      setState({ status: "not-found", info: null, message: "" });
      return undefined;
    }

    let cancelled = false;
    setState({ status: "loading", info: null, message: "" });

    getMeetingInfo(roomCode)
      .then((info) => {
        if (cancelled) return;
        if (!info || info.legacy === true || info.active !== true || info.meetingCode !== roomCode) {
          setState({
            status: "ended",
            info: null,
            message: info?.message || "This meeting is no longer active.",
          });
          return;
        }
        setState({ status: "valid", info, message: "" });
      })
      .catch((err) => {
        if (cancelled) return;
        const status = err?.response?.status;
        const message = err?.response?.data?.message || "";
        if (status === 404 || status === 400) {
          setState({ status: "not-found", info: null, message });
        } else if (status === 410) {
          setState({ status: "ended", info: null, message });
        } else {
          // Network failure, rate limit, or server error: never treat as valid.
          setState({ status: "error", info: null, message });
        }
      });

    return () => { cancelled = true; };
  }, [roomCode, attempt]);

  if (state.status === "loading") return <MeetingLoading />;
  if (state.status === "valid") return <VideoMeet roomInfo={state.info} />;
  return (
    <MeetingStatusPage
      variant={state.status}
      message={state.message}
      onRetry={() => setAttempt((value) => value + 1)}
    />
  );
}
