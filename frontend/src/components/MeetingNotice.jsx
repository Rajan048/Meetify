import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import CloseIcon from "@mui/icons-material/Close";

// Displays meeting termination / removal notices after redirecting out of a room.
export default function MeetingNotice() {
  const location = useLocation();
  const navigate = useNavigate();
  const notice = location.state?.meetingNotice;

  if (!notice) return null;

  const dismiss = () => {
    navigate(location.pathname, { replace: true, state: null });
  };

  return (
    <div className="meeting-notice" role="status" aria-live="polite">
      <span className="meeting-notice-dot" aria-hidden="true" />
      <span className="meeting-notice-text">{notice}</span>
      <button
        type="button"
        className="meeting-notice-close"
        onClick={dismiss}
        aria-label="Dismiss notification"
      >
        <CloseIcon fontSize="small" />
      </button>
    </div>
  );
}
