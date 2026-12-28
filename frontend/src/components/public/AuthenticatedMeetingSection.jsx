import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import VideocamOutlinedIcon from "@mui/icons-material/VideocamOutlined";
import KeyboardIcon from "@mui/icons-material/Keyboard";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CircularProgress from "@mui/material/CircularProgress";
import {
  createInstantMeeting,
  getMeetingInfo,
  joinMeetingAsGuest,
} from "../../utils/guestMeeting";
import { normalizeMeetingInput, storeGuestRoomSession } from "../../utils/useGuestQuickStart";

const describeError = (err, fallback) => {
  if (!err?.response) {
    return "Unable to reach the meeting service. Please check your connection and try again.";
  }
  const status = err.response.status;
  if (status === 401) return "Incorrect meeting passcode. Please try again.";
  if (status === 410) return "This meeting has expired or ended. Ask the host to start a new one.";
  if (status === 404 || status === 400) {
    return "We could not find an active meeting with that code. Check the code and try again.";
  }
  return err.response?.data?.message || fallback;
};

export default function AuthenticatedMeetingSection({ profileName, token, addToUserHistory }) {
  const navigate = useNavigate();
  const [passcode, setPasscode] = useState("");
  const [waitingRoomEnabled, setWaitingRoomEnabled] = useState(false);
  const [busyGenerate, setBusyGenerate] = useState(false);
  const [generateError, setGenerateError] = useState("");
  const [showJoin, setShowJoin] = useState(false);
  const [joinInput, setJoinInput] = useState("");
  const [joinPasscode, setJoinPasscode] = useState("");
  const [requiresPasscode, setRequiresPasscode] = useState(false);
  const [busyJoin, setBusyJoin] = useState(false);
  const [joinError, setJoinError] = useState("");

  const enterRoom = (data, extra = {}) => {
    const session = storeGuestRoomSession(data);
    if (addToUserHistory) {
      addToUserHistory(data.meetingCode).catch(() => {
        // History is supplementary; never block meeting entry.
      });
    }
    navigate(`/${data.meetingCode}`, { state: { guestSession: session, ...extra } });
  };

  const handleGenerate = async (event) => {
    event.preventDefault();
    setGenerateError("");
    setBusyGenerate(true);
    try {
      // The backend derives the host name from the authenticated session.
      const data = await createInstantMeeting("", {
        passcode: passcode.trim(),
        waitingRoomEnabled,
        token,
      });
      enterRoom(data, { instant: true });
    } catch (err) {
      setGenerateError(
        err?.response?.status === 401
          ? "Your session has expired. Please sign in again."
          : describeError(err, "Could not generate a meeting. Please try again.")
      );
    } finally {
      setBusyGenerate(false);
    }
  };

  const handleJoin = async (event) => {
    event.preventDefault();
    setJoinError("");
    const code = normalizeMeetingInput(joinInput);
    if (!code) {
      setJoinError("Enter a valid meeting code or invitation link.");
      return;
    }
    setBusyJoin(true);
    try {
      const info = await getMeetingInfo(code);
      if (info?.meetingCode && info.meetingCode !== code) {
        setJoinError("We could not find an active meeting with that code. Check the code and try again.");
        return;
      }
      setRequiresPasscode(!!info.requiresPasscode);
      const data = await joinMeetingAsGuest(code, "", joinPasscode.trim(), token);
      enterRoom(data);
    } catch (err) {
      if (err?.response?.status === 401 && !joinPasscode.trim()) {
        setRequiresPasscode(true);
        setJoinError("This meeting requires a passcode.");
      } else {
        setJoinError(describeError(err, "Unable to join this meeting. Check the code and try again."));
      }
    } finally {
      setBusyJoin(false);
    }
  };

  return (
    <div className="hero-quickstart quickstart-two-up" id="quick-start" aria-label="Your meeting options">
      <div className="quickstart-card quickstart-primary">
        <div className="quickstart-head">
          <span className="quickstart-icon"><VideocamOutlinedIcon fontSize="small" /></span>
          <div>
            <h2 className="quickstart-title">Generate a Meeting</h2>
            <p className="quickstart-sub">
              Host a room instantly{profileName ? ` as ${profileName}` : ""}.
            </p>
          </div>
        </div>
        <form className="quickstart-form" onSubmit={handleGenerate}>
          <p className="quickstart-desc">
            Your account is automatically the host. A shareable invitation link is ready in the meeting lobby.
          </p>
          <details className="qs-advanced">
            <summary>Meeting settings</summary>
            <label className="qs-label" htmlFor="auth-passcode">
              Meeting passcode <span className="qs-optional">(optional)</span>
            </label>
            <input
              id="auth-passcode"
              className="qs-input"
              type="text"
              placeholder="4–32 characters"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              autoComplete="off"
              maxLength={32}
              disabled={busyGenerate}
            />
            <label className="qs-check">
              <input
                type="checkbox"
                checked={waitingRoomEnabled}
                onChange={(e) => setWaitingRoomEnabled(e.target.checked)}
                disabled={busyGenerate}
              />
              <span>Admit guests from waiting room</span>
            </label>
          </details>
          <div className="qs-bottom">
            {generateError ? <div className="qs-error" role="alert">{generateError}</div> : null}
            <button type="submit" className="btn-primary qs-submit" disabled={busyGenerate}>
              {busyGenerate ? (
                <CircularProgress size={17} thickness={5} color="inherit" aria-hidden="true" />
              ) : (
                <VideocamOutlinedIcon fontSize="small" />
              )}
              {busyGenerate ? "Generating…" : "Generate a Meeting"}
            </button>
          </div>
        </form>
      </div>

      <div className="quickstart-card">
        <div className="quickstart-head">
          <span className="quickstart-icon"><KeyboardIcon fontSize="small" /></span>
          <div>
            <h2 className="quickstart-title">Join a Meeting</h2>
            <p className="quickstart-sub">Enter a meeting code or invitation link.</p>
          </div>
        </div>
        <div className="quickstart-form">
          {!showJoin ? (
            <>
              <p className="quickstart-desc">
                Join an existing room using your profile information—no display name needed.
              </p>
              <div className="qs-bottom">
                <button
                  type="button"
                  className="btn-primary qs-submit"
                  onClick={() => setShowJoin(true)}
                >
                  <ArrowForwardIcon fontSize="small" />
                  Join a Meeting
                </button>
              </div>
            </>
          ) : (
            <form className="auth-join-form" onSubmit={handleJoin}>
              <div className="qs-field">
                <label className="qs-label" htmlFor="auth-join-code">Meeting code or invitation link</label>
                <input
                  id="auth-join-code"
                  className="qs-input"
                  type="text"
                  placeholder="Paste link or enter code"
                  value={joinInput}
                  onChange={(e) => {
                    setJoinInput(e.target.value);
                    setJoinError("");
                  }}
                  autoComplete="off"
                  disabled={busyJoin}
                  autoFocus
                />
              </div>
              {requiresPasscode ? (
                <div className="qs-field">
                  <label className="qs-label" htmlFor="auth-join-passcode">Meeting passcode</label>
                  <input
                    id="auth-join-passcode"
                    className="qs-input"
                    type="password"
                    placeholder="Enter passcode"
                    value={joinPasscode}
                    onChange={(e) => {
                      setJoinPasscode(e.target.value);
                      setJoinError("");
                    }}
                    autoComplete="off"
                    maxLength={32}
                    disabled={busyJoin}
                  />
                </div>
              ) : null}
              <div className="qs-bottom">
                {joinError ? <div className="qs-error" role="alert">{joinError}</div> : null}
                <button type="submit" className="btn-primary qs-submit" disabled={busyJoin || !joinInput.trim()}>
                  {busyJoin ? (
                    <CircularProgress size={17} thickness={5} color="inherit" aria-hidden="true" />
                  ) : (
                    <ArrowForwardIcon fontSize="small" />
                  )}
                  {busyJoin ? "Joining…" : "Join Meeting"}
                </button>
                <button
                  type="button"
                  className="auth-join-cancel"
                  onClick={() => {
                    setShowJoin(false);
                    setJoinInput("");
                    setJoinPasscode("");
                    setRequiresPasscode(false);
                    setJoinError("");
                  }}
                  disabled={busyJoin}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
