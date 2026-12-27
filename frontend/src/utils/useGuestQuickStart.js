import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  createInstantMeeting,
  extractMeetingCode,
  getMeetingInfo,
  joinMeetingAsGuest,
  setGuestSession,
} from "./guestMeeting";

export const guestRoomSession = (data) => ({
  meetingCode: data.meetingCode,
  guestToken: data.guestToken,
  displayName: data.displayName,
  role: data.role || "guest",
  expiresAt: data.expiresAt,
});

export const storeGuestRoomSession = (data) => {
  const session = guestRoomSession(data);
  setGuestSession(data.meetingCode, session);
  return session;
};

export const normalizeMeetingInput = (input) => {
  const code = extractMeetingCode(input);
  return /^[A-Za-z0-9_-]{3,64}$/.test(code) ? code : "";
};

const describeMeetingError = (err, fallback) => {
  if (err?.code === "PASSCODE_REQUIRED") return "This meeting requires a passcode.";
  if (err?.code === "MEETING_INACTIVE") return "This meeting has ended or is no longer available.";
  if (!err?.response) {
    return "Unable to reach the meeting service. Please check your connection and try again.";
  }
  const status = err.response.status;
  if (status === 410) return "This meeting has ended or expired. Ask the host to start a new one.";
  if (status === 404 || status === 400) {
    return "We could not find an active meeting with that code. Check the code and try again.";
  }
  if (status === 401) return "Incorrect meeting passcode. Please try again.";
  return err.response?.data?.message || fallback;
};

export function useGuestQuickStart({ onNavigateToRoom } = {}) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [errorCode, setErrorCode] = useState("");

  const clearError = useCallback(() => {
    setError("");
    setErrorCode("");
  }, []);

  const enterRoom = useCallback((data, extra = {}) => {
    clearError();
    const session = storeGuestRoomSession(data);
    if (onNavigateToRoom) onNavigateToRoom(data.meetingCode);
    navigate(`/${data.meetingCode}`, { state: { guestSession: session, ...extra } });
    return data;
  }, [navigate, onNavigateToRoom, clearError]);

  const startQuickMeeting = useCallback(async ({ name, passcode = "", waitingRoomEnabled = false } = {}) => {
    const cleanName = (name || "").trim();
    if (cleanName.length < 2) {
      setError("Please enter your display name (at least 2 characters).");
      return null;
    }

    clearError();
    setBusy(true);
    try {
      const data = await createInstantMeeting(cleanName, { passcode, waitingRoomEnabled });
      return enterRoom(data, { instant: true });
    } catch (err) {
      setError(describeMeetingError(err, "Could not start an instant meeting. Please try again."));
      setErrorCode(err?.response?.status ? String(err.response.status) : (err?.code || ""));
      throw err;
    } finally {
      setBusy(false);
    }
  }, [enterRoom, clearError]);

  const joinQuickMeeting = useCallback(async ({ code: rawCode, name, passcode = "" } = {}) => {
    const code = normalizeMeetingInput(rawCode);
    const cleanName = (name || "").trim();
    if (!code) {
      setError("Enter a valid meeting code or invitation link.");
      return null;
    }
    if (cleanName.length < 2) {
      setError("Please enter your display name (at least 2 characters).");
      return null;
    }

    clearError();
    setBusy(true);
    try {
      const info = await getMeetingInfo(code);
      if (info?.meetingCode && info.meetingCode !== code) {
        const mismatch = new Error("Meeting code mismatch.");
        mismatch.code = "MEETING_INACTIVE";
        throw mismatch;
      }
      if (info?.active !== true || info?.legacy === true) {
        const inactive = new Error("This meeting has ended or is no longer available.");
        inactive.code = "MEETING_INACTIVE";
        throw inactive;
      }
      if (info.requiresPasscode && !String(passcode || "").trim()) {
        const needsPasscode = new Error("This meeting requires a passcode.");
        needsPasscode.code = "PASSCODE_REQUIRED";
        throw needsPasscode;
      }
      const data = await joinMeetingAsGuest(code, cleanName, passcode.trim());
      return enterRoom(data);
    } catch (err) {
      setError(describeMeetingError(err, "Unable to join this meeting. Check the code and try again."));
      setErrorCode(err?.response?.status ? String(err.response.status) : (err?.code || ""));
      throw err;
    } finally {
      setBusy(false);
    }
  }, [enterRoom, clearError]);

  return { startQuickMeeting, joinQuickMeeting, busy, error, errorCode, setError };
}
