import axios from "axios";
import server from "../environment";

const api = axios.create({
  baseURL: `${server}/api/v1`,
  timeout: 15000,
});

export const createInstantMeeting = async (name, options = {}) => {
  const { passcode = "", waitingRoomEnabled = false, token = "" } = options;
  const res = await api.post("/meetings/guest", {
    name,
    passcode,
    waitingRoomEnabled,
    token,
  });
  return res.data;
};

export const getMeetingInfo = async (code) => {
  const res = await api.get(`/meetings/${encodeURIComponent(code)}`);
  return res.data;
};

export const joinMeetingAsGuest = async (code, name, passcode = "", token = "") => {
  const res = await api.post(`/meetings/${encodeURIComponent(code)}/join`, {
    name,
    passcode,
    token,
  });
  return res.data;
};

// Accepts a room code, /code path, or full meeting invitation link.
export const getMeetingInvitationUrl = (roomCode) => {
  const code = String(roomCode || "").trim();
  if (!code) return "";

  const configuredOrigin = String(process.env.REACT_APP_APP_URL || "").trim().replace(/\/$/, "");
  const origin = configuredOrigin || (typeof window !== "undefined" ? window.location.origin : "");
  if (!origin) return `/${encodeURIComponent(code)}`;
  return `${origin}/${encodeURIComponent(code)}`;
};

export const extractMeetingCode = (input) => {
  const raw = String(input || "").trim();
  if (!raw) return "";
  try {
    if (raw.startsWith("http://") || raw.startsWith("https://")) {
      const u = new URL(raw);
      const parts = u.pathname.split("/").filter(Boolean);
      return parts[parts.length - 1] || "";
    }
  } catch {
    // fall through
  }
  return raw.replace(/^\/+/, "").split("/")[0];
};

export const isGuestSessionValid = (session, roomCode) => {
  if (!session || !session.guestToken) return false;
  if (roomCode && session.meetingCode !== roomCode) return false;
  // HMAC credential payload is base64url JSON with an `exp` timestamp.
  try {
    const body = session.guestToken.split(".")[0];
    const base64 = body.replace(/-/g, "+").replace(/_/g, "/");
    const pad = "=".repeat((4 - (base64.length % 4)) % 4);
    const payload = JSON.parse(decodeURIComponent(escape(atob(base64 + pad))));
    return typeof payload.exp === "number" && payload.exp > Date.now();
  } catch {
    return false;
  }
};

export const getGuestSession = (roomCode) => {
  try {
    const raw = sessionStorage.getItem(`meetify_guest_${roomCode}`);
    const session = raw ? JSON.parse(raw) : null;
    return isGuestSessionValid(session, roomCode) ? session : null;
  } catch {
    return null;
  }
};

export const setGuestSession = (roomCode, data) => {
  sessionStorage.setItem(`meetify_guest_${roomCode}`, JSON.stringify(data));
};

export const clearGuestSession = (roomCode) => {
  sessionStorage.removeItem(`meetify_guest_${roomCode}`);
};
