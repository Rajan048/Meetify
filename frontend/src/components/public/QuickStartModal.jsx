import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import CloseIcon from "@mui/icons-material/Close";
import VideocamOutlinedIcon from "@mui/icons-material/VideocamOutlined";
import CircularProgress from "@mui/material/CircularProgress";
import { useGuestQuickStart } from "../../utils/useGuestQuickStart";

export default function QuickStartModal({ open, onClose }) {
  const [displayName, setDisplayName] = useState("");
  const [showValidation, setShowValidation] = useState(false);
  const inputRef = useRef(null);
  const modalRef = useRef(null);
  const { startQuickMeeting, busy, error, setError } = useGuestQuickStart();

  const validName = displayName.trim().length >= 2;

  useEffect(() => {
    if (!open) {
      setDisplayName("");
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
      const focusable = Array.from(modal.querySelectorAll("button:not(:disabled), input:not(:disabled)"));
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

  if (!open) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validName || busy) {
      setShowValidation(true);
      return;
    }
    try {
      await startQuickMeeting({ name: displayName.trim() });
    } catch {
      // Error is displayed in the modal.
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

        <h2 id="qs-modal-title" className="qs-modal-title">Start an instant meeting</h2>
        <p id="qs-modal-description" className="qs-modal-description">
          Create a meeting in seconds. No account required.
        </p>

        <form className="qs-modal-form" onSubmit={handleSubmit} noValidate>
          <label className="qs-modal-label" htmlFor="qs-modal-name">Your name</label>
          <input
            id="qs-modal-name"
            ref={inputRef}
            type="text"
            className={`qs-modal-input${showValidation && !validName ? " is-invalid" : ""}`}
            value={displayName}
            onChange={(event) => {
              setDisplayName(event.target.value);
              if (error) setError("");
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
          {error ? (
            <p className="qs-modal-error" role="alert">{error}</p>
          ) : null}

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
              <span>{busy ? "Creating…" : "Start meeting"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
