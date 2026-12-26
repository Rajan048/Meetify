import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { createInstantMeeting, setGuestSession } from "./guestMeeting";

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

export function useGuestQuickStart() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const startQuickMeeting = useCallback(async ({ name, passcode = "", waitingRoomEnabled = false } = {}) => {
    const cleanName = (name || "").trim();
    if (cleanName.length < 2) {
      setError("Please enter your display name (at least 2 characters).");
      return null;
    }

    setError("");
    setBusy(true);
    try {
      const data = await createInstantMeeting(cleanName, { passcode, waitingRoomEnabled });
      const session = storeGuestRoomSession(data);
      navigate(`/${data.meetingCode}`, { state: { guestSession: session, instant: true } });
      return data;
    } catch (err) {
      const message = !err?.response
        ? "Unable to reach the meeting service. Please check your connection and try again."
        : err.response?.data?.message || "Could not start an instant meeting. Please try again.";
      setError(message);
      throw err;
    } finally {
      setBusy(false);
    }
  }, [navigate]);

  return { startQuickMeeting, busy, error, setError };
}
