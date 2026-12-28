import httpStatus from "http-status";
import {
  createGuestMeeting,
  getMeetingByCode,
  isValidName,
  isValidPasscode,
  isValidRoomCode,
  normalizeRoomCode,
  sanitizeName,
  hashGuestToken,
  safeCompareHex,
  issueGuestCredential,
  isGuestRemoved,
  getMeetingUnavailableReason,
  getUserBySessionToken,
} from "./guest.controller.js";
import { endMeetingForEveryone } from "./socketManager.js";

// Resolves an optional registered-user session without weakening guest access.
export const resolveSessionUser = async (req) => {
  const token = String(
    req.body?.token
    || req.headers["x-user-token"]
    || req.headers.authorization?.replace(/^Bearer\s+/i, "")
    || ""
  ).trim();
  if (!token) return { token: "", user: null };
  const user = await getUserBySessionToken(token);
  return { token, user };
};

const profileNameFor = (user) => sanitizeName(user?.name) || sanitizeName(user?.username);
const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 40;
const hits = new Map();

export const guestRateLimit = (req, res, next) => {
  const ip = req.ip || req.headers["x-forwarded-for"] || "unknown";
  const now = Date.now();
  const entry = hits.get(ip) || { count: 0, start: now };
  if (now - entry.start > WINDOW_MS) {
    entry.count = 0;
    entry.start = now;
  }
  entry.count += 1;
  hits.set(ip, entry);
  if (hits.size > 5000) {
    for (const [key, val] of hits.entries()) {
      if (now - val.start > WINDOW_MS) hits.delete(key);
    }
  }
  if (entry.count > MAX_REQUESTS) {
    return res.status(429).json({ message: "Too many requests. Please try again later." });
  }
  return next();
};

export const createGuestMeetingHandler = async (req, res) => {
  try {
    const { token, user } = await resolveSessionUser(req);
    if (token && !user) {
      return res.status(httpStatus.UNAUTHORIZED).json({ message: "Invalid session. Please sign in again." });
    }
    // Authenticated hosts use their profile name; guests provide a display name.
    const hostName = user ? profileNameFor(user) : sanitizeName(req.body?.name);
    const hostUserId = user ? user._id.toString() : null;
    const passcode = String(req.body?.passcode || "").trim();
    const waitingRoomEnabled = req.body?.waitingRoomEnabled === true;
    if (!isValidName(hostName)) {
      return res.status(httpStatus.BAD_REQUEST).json({ message: "A valid display name is required." });
    }
    if (!isValidPasscode(passcode)) {
      return res.status(httpStatus.BAD_REQUEST).json({ message: "Passcode must be 4–32 characters." });
    }
    const { meeting, guestToken, guestTokenExpiresAt } = await createGuestMeeting({
      hostName,
      passcode,
      waitingRoomEnabled,
      hostUserId,
    });
    return res.status(httpStatus.CREATED).json({
      meetingCode: meeting.meetingCode,
      guestToken,
      guestTokenExpiresAt,
      role: "host",
      displayName: hostName,
      expiresAt: meeting.expiresAt,
      requiresPasscode: !!meeting.passcodeHash,
      waitingRoomEnabled: !!meeting.waitingRoomEnabled,
    });
  } catch (e) {
    console.error("createGuestMeeting error", e);
    return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({ message: "Could not create meeting." });
  }
};

export const getGuestMeetingHandler = async (req, res) => {
  try {
    const code = normalizeRoomCode(req.params.code);
    if (!isValidRoomCode(code)) {
      return res.status(httpStatus.BAD_REQUEST).json({ message: "Invalid meeting code." });
    }
    const meeting = await getMeetingByCode(code);
    // Only meetings backed by a real record can be validated or joined.
    if (!meeting) {
      return res.status(httpStatus.NOT_FOUND).json({ message: "Meeting not found." });
    }
    const unavailable = getMeetingUnavailableReason(meeting);
    if (unavailable) {
      return res.status(httpStatus.GONE).json({ message: unavailable });
    }
    // Return only non-sensitive join metadata; never hashes, tokens, or owner details.
    return res.status(httpStatus.OK).json({
      meetingCode: meeting.meetingCode,
      isGuestRoom: !!meeting.isGuestRoom,
      active: true,
      expiresAt: meeting.expiresAt || null,
      requiresPasscode: !!meeting.passcodeHash,
      waitingRoomEnabled: !!meeting.waitingRoomEnabled,
    });
  } catch (e) {
    console.error("getGuestMeeting error", e);
    return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({ message: "Could not validate meeting." });
  }
};

export const joinGuestMeetingHandler = async (req, res) => {
  try {
    const code = normalizeRoomCode(req.params.code);
    const { token, user } = await resolveSessionUser(req);
    if (token && !user) {
      return res.status(httpStatus.UNAUTHORIZED).json({ message: "Invalid session. Please sign in again." });
    }
    const name = user ? profileNameFor(user) : sanitizeName(req.body?.name);
    const passcode = String(req.body?.passcode || "").trim();
    if (!isValidRoomCode(code)) {
      return res.status(httpStatus.BAD_REQUEST).json({ message: "Invalid meeting code." });
    }
    if (!isValidName(name)) {
      return res.status(httpStatus.BAD_REQUEST).json({ message: "A valid display name is required." });
    }
    if (!isValidPasscode(passcode)) {
      return res.status(httpStatus.BAD_REQUEST).json({ message: "Invalid passcode." });
    }
    const meeting = await getMeetingByCode(code);
    if (!meeting) {
      return res.status(httpStatus.NOT_FOUND).json({ message: "Meeting not found." });
    }
    const unavailable = getMeetingUnavailableReason(meeting);
    if (unavailable) {
      return res.status(httpStatus.GONE).json({ message: unavailable });
    }
    if (isGuestRemoved(meeting, name)) {
      return res.status(httpStatus.FORBIDDEN).json({ message: "The host has removed you from this meeting." });
    }
    if (meeting.passcodeHash) {
      if (!passcode || !safeCompareHex(hashGuestToken(passcode), meeting.passcodeHash)) {
        return res.status(httpStatus.UNAUTHORIZED).json({ message: "Incorrect meeting passcode." });
      }
    }

    // Room-scoped, temporary participant credential (never a user account).
    // Never issue a credential for a room without an existing DB record.
    const isOwningUser = !!(user && meeting.hostUserId && meeting.hostUserId === user._id.toString());
    const role = isOwningUser ? "host" : "guest";
    const expiresAt = meeting.expiresAt || new Date(Date.now() + 12 * 60 * 60 * 1000);
    const guestToken = issueGuestCredential({
      roomCode: meeting.meetingCode,
      role,
      displayName: name,
      expiresAt,
      userId: isOwningUser ? user._id.toString() : null,
    });
    return res.status(httpStatus.OK).json({
      meetingCode: meeting.meetingCode,
      guestToken,
      role,
      displayName: name,
      expiresAt,
      waitingRoomEnabled: !!meeting.waitingRoomEnabled,
    });
  } catch (e) {
    console.error("joinGuestMeeting error", e);
    return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({ message: "Could not join meeting." });
  }
};

// Backend-authoritative host termination; broadcasts to all sockets in the room.
export const endGuestMeetingHandler = async (req, res) => {
  try {
    const code = normalizeRoomCode(req.params.code);
    if (!isValidRoomCode(code)) {
      return res.status(httpStatus.BAD_REQUEST).json({ message: "Invalid meeting code." });
    }
    const guestToken = String(
      req.body?.guestToken || req.headers["x-guest-token"] || ""
    ).trim();
    const { user } = await resolveSessionUser(req);
    const result = await endMeetingForEveryone({ roomCode: code, guestToken, user });
    if (!result.ok) {
      if (result.status === 404) return res.status(httpStatus.NOT_FOUND).json({ message: result.message });
      if (result.status === 403) return res.status(httpStatus.FORBIDDEN).json({ message: result.message });
      return res.status(httpStatus.BAD_REQUEST).json({ message: result.message });
    }
    return res.status(httpStatus.OK).json({
      ok: true,
      meetingCode: code,
      message: "The host has ended this meeting.",
    });
  } catch (e) {
    console.error("endGuestMeeting error", e);
    return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({ message: "Could not end meeting." });
  }
};
