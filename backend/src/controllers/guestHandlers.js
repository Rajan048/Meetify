import httpStatus from "http-status";
import {
  createGuestMeeting,
  getMeetingByCode,
  isRoomExpired,
  isValidName,
  isValidPasscode,
  isValidRoomCode,
  normalizeRoomCode,
  sanitizeName,
  hashGuestToken,
  safeCompareHex,
  issueGuestCredential,
  isGuestRemoved,
} from "./guest.controller.js";
import { Meeting } from "../models/meeting.models.js";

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
    const hostName = sanitizeName(req.body?.name);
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
    // Legacy/ephemeral room: no DB record means it can still be joined (existing behavior).
    if (!meeting) {
      return res.status(httpStatus.OK).json({
        meetingCode: code,
        isGuestRoom: false,
        active: true,
        expiresAt: null,
        requiresPasscode: false,
        waitingRoomEnabled: false,
        legacy: true,
      });
    }
    if (meeting.active === false) {
      return res.status(httpStatus.NOT_FOUND).json({ message: "Meeting not found or has ended." });
    }
    if (isRoomExpired(meeting)) {
      return res.status(httpStatus.GONE).json({ message: "This meeting has expired." });
    }
    return res.status(httpStatus.OK).json({
      meetingCode: meeting.meetingCode,
      isGuestRoom: !!meeting.isGuestRoom,
      active: meeting.active !== false,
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
    const name = sanitizeName(req.body?.name);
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
    const meeting = await Meeting.findOne({ meetingCode: code });
    if (meeting && meeting.active === false) {
      return res.status(httpStatus.NOT_FOUND).json({ message: "Meeting not found or has ended." });
    }
    if (meeting && isRoomExpired(meeting)) {
      return res.status(httpStatus.GONE).json({ message: "This meeting has expired." });
    }
    if (isGuestRemoved(meeting, name)) {
      return res.status(httpStatus.FORBIDDEN).json({ message: "The host has removed you from this meeting." });
    }
    if (meeting && meeting.passcodeHash) {
      if (!passcode || !safeCompareHex(hashGuestToken(passcode), meeting.passcodeHash)) {
        return res.status(httpStatus.UNAUTHORIZED).json({ message: "Incorrect meeting passcode." });
      }
    }

    // Room-scoped, temporary participant credential (never a user account).
    const expiresAt = meeting && meeting.expiresAt ? meeting.expiresAt : new Date(Date.now() + 12 * 60 * 60 * 1000);
    const guestToken = issueGuestCredential({
      roomCode: meeting ? meeting.meetingCode : code,
      role: "guest",
      displayName: name,
      expiresAt,
    });
    return res.status(httpStatus.OK).json({
      meetingCode: meeting ? meeting.meetingCode : code,
      guestToken,
      role: "guest",
      displayName: name,
      expiresAt,
      waitingRoomEnabled: meeting ? !!meeting.waitingRoomEnabled : false,
    });
  } catch (e) {
    console.error("joinGuestMeeting error", e);
    return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({ message: "Could not join meeting." });
  }
};
