import crypto from "crypto";
import { Meeting } from "../models/meeting.models.js";

const ROOM_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const ALLOWED_CHARS = /^[A-Za-z0-9_-]{3,64}$/;
const CREDENTIAL_SECRET =
  process.env.GUEST_CREDENTIAL_SECRET || crypto.randomBytes(32).toString("hex");

export const normalizeRoomCode = (value = "") => String(value).trim();

// Accept legacy codes to avoid breaking existing rooms/links.
export const isValidRoomCode = (value) => {
  const v = normalizeRoomCode(value);
  return v.length >= 3 && v.length <= 64 && ALLOWED_CHARS.test(v);
};

export const generateRoomCode = () =>
  crypto.randomBytes(9).toString("base64url").slice(0, 12);

export const hashGuestToken = (token) =>
  crypto.createHash("sha256").update(String(token)).digest("hex");

export const safeCompareHex = (a, b) => {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

// Temporary, room-scoped credential. Never stored on the User collection and
// cannot be used to access registered-user accounts or dashboards.
export const issueGuestCredential = ({ roomCode, role, displayName, expiresAt }) => {
  const payload = {
    roomCode,
    role,
    displayName: String(displayName || "Guest").slice(0, 60),
    exp: new Date(expiresAt).getTime(),
    jti: crypto.randomBytes(8).toString("hex"),
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", CREDENTIAL_SECRET)
    .update(body)
    .digest("base64url");
  return `${body}.${sig}`;
};

export const verifyGuestCredential = (token, { roomCode, role, expiresAt } = {}) => {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = crypto
    .createHmac("sha256", CREDENTIAL_SECRET)
    .update(body)
    .digest("base64url");
  const bufSig = Buffer.from(sig);
  const bufExpected = Buffer.from(expected);
  if (bufSig.length !== bufExpected.length || !crypto.timingSafeEqual(bufSig, bufExpected)) {
    return null;
  }
  let payload;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (roomCode && payload.roomCode !== roomCode) return null;
  if (role && payload.role !== role) return null;
  if (!payload.exp || payload.exp <= Date.now()) return null;
  if (expiresAt && payload.exp > new Date(expiresAt).getTime() + 1000) return null;
  return payload;
};

export const isRoomExpired = (meeting) => {
  if (!meeting) return true;
  if (meeting.expiresAt) return new Date(meeting.expiresAt).getTime() < Date.now();
  // Legacy rooms (no expiresAt) are treated as active to preserve existing links.
  return false;
};

// Single authoritative reason a meeting cannot be entered or continued.
export const getMeetingUnavailableReason = (meeting) => {
  if (!meeting) return "Meeting not found.";
  if (meeting.active === false || meeting.endedAt) return "This meeting has ended.";
  if (isRoomExpired(meeting)) return "This meeting has expired.";
  return null;
};

export const createGuestMeeting = async ({ hostName, passcode = "", waitingRoomEnabled = false }) => {
  let meetingCode = generateRoomCode();
  for (let i = 0; i < 5; i++) {
    // eslint-disable-next-line no-await-in-loop
    const exists = await Meeting.findOne({ meetingCode });
    if (!exists) break;
    meetingCode = generateRoomCode();
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + ROOM_TTL_MS);
  const guestToken = issueGuestCredential({
    roomCode: meetingCode,
    role: "host",
    displayName: hostName,
    expiresAt,
  });
  const meeting = await Meeting.create({
    meetingCode,
    isGuestRoom: true,
    hostGuestName: hostName,
    hostGuestTokenHash: hashGuestToken(guestToken),
    guestSessionCreatedAt: now,
    passcodeHash: passcode ? hashGuestToken(passcode) : null,
    waitingRoomEnabled: !!waitingRoomEnabled,
    expiresAt,
    active: true,
  });

  return { meeting, guestToken, guestTokenExpiresAt: expiresAt };
};

export const getMeetingByCode = async (code) => {
  const meetingCode = normalizeRoomCode(code);
  if (!isValidRoomCode(meetingCode)) return null;
  return Meeting.findOne({ meetingCode });
};

export const sanitizeName = (name = "") =>
  String(name)
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 60);

export const isValidName = (name) => {
  const n = sanitizeName(name);
  return n.length >= 2 && n.length <= 60;
};

export const isValidPasscode = (passcode = "") => {
  const p = String(passcode).trim();
  return p.length === 0 || (p.length >= 4 && p.length <= 32);
};

// Verifies that a room-scoped credential belongs to this meeting's actual host.
export const verifyHostMeetingCredential = (token, meeting) => {
  if (!meeting || !meeting.isGuestRoom || !token) return false;
  const credential = verifyGuestCredential(token, {
    roomCode: meeting.meetingCode,
    role: "host",
    expiresAt: meeting.expiresAt || undefined,
  });
  return !!credential && safeCompareHex(hashGuestToken(token), meeting.hostGuestTokenHash);
};

export const isGuestRemoved = (meeting, name) => {
  if (!meeting || !Array.isArray(meeting.removedGuestNames)) return false;
  const target = sanitizeName(name).toLowerCase();
  if (!target) return false;
  return meeting.removedGuestNames.some((removed) => sanitizeName(removed).toLowerCase() === target);
};
