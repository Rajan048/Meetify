import React, { useCallback, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import CloseIcon from "@mui/icons-material/Close";
import VideocamOutlinedIcon from "@mui/icons-material/VideocamOutlined";
import KeyboardIcon from "@mui/icons-material/Keyboard";
import CircularProgress from "@mui/material/CircularProgress";
import { AuthContext } from "../../contexts/AuthContext";
import { useGuestQuickStart } from "../../utils/useGuestQuickStart";
import { QUICK_START_EVENT } from "../../utils/quickStartEvent";

export function useQuickStartControl() {
  const [open, setOpen] = useState(false);
  const openModal = useCallback(() => setOpen(true), []);
  const closeModal = useCallback(() => setOpen(false), []);

  useEffect(() => {
    const onRequest = () => setOpen(true);
    window.addEventListener(QUICK_START_EVENT, onRequest);
    return () => window.removeEventListener(QUICK_START_EVENT, onRequest);
  }, []);

  return { open, setOpen, openModal, closeModal };
}

export function QuickStartButton({ onClick, className = "public-nav-quickstart", dark = false, label = "Quick Start" }) {
  return (
    <button
      type="button"
      className={`${className}${dark ? " quickstart-dark-btn" : ""}`}
      onClick={onClick}
      aria-haspopup="dialog"
    >
      <VideocamOutlinedIcon fontSize="small" />
      <span>{label}</span>
    </button>
  );
}

export default function QuickStartModal({ open, onClose }) {
  const [mode, setMode] = useState("create");
  const [displayName, setDisplayName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [joinPasscode, setJoinPasscode] = useState("");
  const [requiresPasscode, setRequiresPasscode] = useState(false);
  const [createPasscode, setCreatePasscode] = useState("");
  const [waitingRoomEnabled, setWaitingRoomEnabled] = useState(false);
  const [showValidation, setShowValidation] = useState(false);
  const inputRef = useRef(null);
  const modalRef = useRef(null);
  const { addToUserHistory } = useContext(AuthContext);

  const recordInHistory = useCallback((meetingCode) => {
    if (!localStorage.getItem("token") || !addToUserHistory) return;
    addToUserHistory(meetingCode).catch(() => {
      // History is supplementary; never block meeting entry.
    });
  }, [addToUserHistory]);

  const { startQuickMeeting, joinQuickMeeting, busy, error, errorCode, setError } = useGuestQuickStart({
    onNavigateToRoom: recordInHistory,
  });

  const validName = displayName.trim().length >= 2;

  useEffect(() => {
    if (!open) {
      setMode("create");
      setDisplayName("");
      setJoinCode("");
      setJoinPasscode("");
      setRequiresPasscode(false);
      setCreatePasscode("");
      setWaitingRoomEnabled(false);
      setShowValidation(false);
      setError("");
      return undefined;
    }

    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 0);
    const onKeyDown = (event) => {
      if (event.key === "Escape" && !busy) {
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const modal = modalRef.current;
      if (!modal) return;
      const focusable = Array.from(modal.querySelectorAll("button:not(:disabled), input:not(:disabled), summary"));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
    };
  }, [open, busy, onClose, setError]);

  useEffect(() => {
    if (open) window.setTimeout(() => inputRef.current?.focus(), 0);
  }, [open, mode]);

  if (!open) return null;

  const switchMode = (nextMode) => {
    if (busy || nextMode === mode) return;
    setMode(nextMode);
    setShowValidation(false);
    setError("");
  };

  const handleCreate = async (event) => {
    event.preventDefault();
    if (!validName || busy) {
      setShowValidation(true);
      return;
    }
    try {
      await startQuickMeeting({
        name: displayName.trim(),
        passcode: createPasscode.trim(),
        waitingRoomEnabled,
      });
    } catch {
      // Error is displayed in the modal.
    }
  };

  const handleJoin = async (event) => {
    event.preventDefault();
    if (!joinCode.trim() || !validName || busy) {
      setShowValidation(true);
      return;
    }
    try {
      await joinQuickMeeting({
        code: joinCode,
        name: displayName.trim(),
        passcode: joinPasscode.trim(),
      });
    } catch (err) {
      if (errorCode === "PASSCODE_REQUIRED" || errorCode === "401") {
        setRequiresPasscode(true);
      }
    }
  };

  return createPortal(
    <div
      className="qs-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div
        ref={modalRef}
        className="qs-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="qs-modal-title"
        aria-describedby="qs-modal-description"
      >
        <button
          type="button"
          className="qs-modal-close"
          onClick={onClose}
          disabled={busy}
          aria-label="Close dialog"
        >
          <CloseIcon fontSize="small" />
        </button>

        <div className="qs-modal-icon" aria-hidden="true">
          <VideocamOutlinedIcon fontSize="small" />
        </div>

        <h2 id="qs-modal-title" className="qs-modal-title">Quick Start</h2>
        <p id="qs-modal-description" className="qs-modal-description">
          Create a meeting or join one with a code or invitation link. No account required.
        </p>

        <div className="qs-modal-options" role="tablist" aria-label="Quick Start options">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "create"}
            className={`qs-modal-option${mode === "create" ? " active" : ""}`}
            onClick={() => switchMode("create")}
            disabled={busy}
          >
            <VideocamOutlinedIcon fontSize="small" />
            <span>
              <strong>Create a new meeting</strong>
              <small>Host a room and share the link</small>
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "join"}
            className={`qs-modal-option${mode === "join" ? " active" : ""}`}
            onClick={() => switchMode("join")}
            disabled={busy}
          >
            <KeyboardIcon fontSize="small" />
            <span>
              <strong>Join an existing meeting</strong>
              <small>Use a code or invitation URL</small>
            </span>
          </button>
        </div>

        {mode === "create" ? (
          <form className="qs-modal-form" onSubmit={handleCreate} noValidate>
            <label className="qs-modal-label" htmlFor="qs-modal-name">Your name</label>
            <input
              id="qs-modal-name"
              ref={inputRef}
              type="text"
              className={`qs-modal-input${showValidation && !validName ? " is-invalid" : ""}`}
              value={displayName}
              onChange={(event) => {
                setDisplayName(event.target.value);
                setError("");
              }}
              onBlur={() => setShowValidation(true)}
              placeholder="Enter your display name"
              maxLength={60}
              autoComplete="nickname"
              aria-invalid={showValidation && !validName}
              aria-describedby={showValidation && !validName ? "qs-modal-validation" : undefined}
              disabled={busy}
            />
            {showValidation && !validName ? (
              <p id="qs-modal-validation" className="qs-modal-validation" role="alert">
                Please enter your name (at least 2 characters).
              </p>
            ) : null}

            <details className="qs-modal-advanced">
              <summary>Advanced settings</summary>
              <label className="qs-modal-label" htmlFor="qs-modal-create-passcode">Meeting passcode (optional)</label>
              <input
                id="qs-modal-create-passcode"
                type="text"
                className="qs-modal-input"
                value={createPasscode}
                onChange={(event) => setCreatePasscode(event.target.value)}
                placeholder="4–32 characters"
                maxLength={32}
                autoComplete="off"
                disabled={busy}
              />
              <label className="qs-modal-check">
                <input
                  type="checkbox"
                  checked={waitingRoomEnabled}
                  onChange={(event) => setWaitingRoomEnabled(event.target.checked)}
                  disabled={busy}
                />
                <span>Admit guests from waiting room</span>
              </label>
            </details>

            {error ? <p className="qs-modal-error" role="alert">{error}</p> : null}

            <div className="qs-modal-actions">
              <button
                type="button"
                className="qs-modal-btn qs-modal-btn-secondary"
                onClick={onClose}
                disabled={busy}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="qs-modal-btn qs-modal-btn-primary"
                disabled={!validName || busy}
              >
                {busy ? (
                  <CircularProgress size={16} thickness={5} color="inherit" aria-hidden="true" />
                ) : (
                  <VideocamOutlinedIcon sx={{ fontSize: 17 }} aria-hidden="true" />
                )}
                <span>{busy ? "Creating…" : "Create meeting"}</span>
              </button>
            </div>
          </form>
        ) : (
          <form className="qs-modal-form" onSubmit={handleJoin} noValidate>
            <label className="qs-modal-label" htmlFor="qs-modal-code">Meeting code or invitation link</label>
            <input
              id="qs-modal-code"
              ref={inputRef}
              type="text"
              className={`qs-modal-input${showValidation && !joinCode.trim() ? " is-invalid" : ""}`}
              value={joinCode}
              onChange={(event) => {
                setJoinCode(event.target.value);
                setError("");
              }}
              onBlur={() => setShowValidation(true)}
              placeholder="Paste link or enter code"
              autoComplete="off"
              disabled={busy}
            />
            {showValidation && !joinCode.trim() ? (
              <p className="qs-modal-validation" role="alert">
                Enter a valid meeting code or invitation link.
              </p>
            ) : null}

            <label className="qs-modal-label" htmlFor="qs-modal-join-name">Your name</label>
            <input
              id="qs-modal-join-name"
              type="text"
              className={`qs-modal-input${showValidation && !validName ? " is-invalid" : ""}`}
              value={displayName}
              onChange={(event) => {
                setDisplayName(event.target.value);
                setError("");
              }}
              onBlur={() => setShowValidation(true)}
              placeholder="Enter your display name"
              maxLength={60}
              autoComplete="nickname"
              aria-invalid={showValidation && !validName}
              disabled={busy}
            />

            {requiresPasscode ? (
              <>
                <label className="qs-modal-label" htmlFor="qs-modal-join-passcode">Meeting passcode</label>
                <input
                  id="qs-modal-join-passcode"
                  type="password"
                  className="qs-modal-input"
                  value={joinPasscode}
                  onChange={(event) => {
                    setJoinPasscode(event.target.value);
                    setError("");
                  }}
                  placeholder="Enter the meeting passcode"
                  maxLength={32}
                  autoComplete="off"
                  disabled={busy}
                />
              </>
            ) : null}

            {showValidation && !validName ? (
              <p className="qs-modal-validation" role="alert">
                Please enter your name (at least 2 characters).
              </p>
            ) : null}
            {error ? <p className="qs-modal-error" role="alert">{error}</p> : null}

            <div className="qs-modal-actions">
              <button
                type="button"
                className="qs-modal-btn qs-modal-btn-secondary"
                onClick={onClose}
                disabled={busy}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="qs-modal-btn qs-modal-btn-primary"
                disabled={!joinCode.trim() || !validName || busy}
              >
                {busy ? (
                  <CircularProgress size={16} thickness={5} color="inherit" aria-hidden="true" />
                ) : (
                  <KeyboardIcon sx={{ fontSize: 17 }} aria-hidden="true" />
                )}
                <span>{busy ? "Joining…" : "Join meeting"}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}
