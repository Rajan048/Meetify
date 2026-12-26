import React from "react";
import CircularProgress from "@mui/material/CircularProgress";
import PublicLayout from "./PublicLayout";
import PrimaryButton from "./PrimaryButton";
import SecondaryButton from "./SecondaryButton";

export const QUICK_START_EVENT = "meetify:quick-start";

export const requestQuickStart = () => {
  window.dispatchEvent(new CustomEvent(QUICK_START_EVENT));
};

export function MeetingLoading() {
  return (
    <div className="meeting-loading" role="status" aria-live="polite">
      <div className="meeting-loading-inner">
        <img src="/brand.svg" alt="Meetify" className="meeting-loading-brand" />
        <CircularProgress size={28} thickness={4} sx={{ color: "#2563EB" }} />
        <p>Checking meeting link…</p>
      </div>
    </div>
  );
}

export default function MeetingStatusPage({ variant = "not-found", message = "", onRetry }) {
  const copy = (() => {
    if (variant === "ended") {
      return {
        code: "410",
        heading: "This meeting has ended",
        description:
          message && /expired/i.test(message)
            ? "This meeting has expired. Ask the host to start a new one."
            : "This meeting has ended or is no longer available. Ask the host to start a new one.",
      };
    }
    if (variant === "error") {
      return {
        code: "!",
        heading: "Couldn't verify this meeting",
        description:
          "We couldn't check this meeting link right now. Please try again in a moment.",
      };
    }
    return {
      code: "404",
      heading: "Meeting not found",
      description: "This meeting link is invalid or the meeting is no longer available.",
    };
  })();

  return (
    <PublicLayout>
      <div className="notfound">
        <div className="notfound-inner">
          <div className="notfound-code" aria-hidden="true">{copy.code}</div>
          <h1>{copy.heading}</h1>
          <p>{copy.description}</p>
          <div className="notfound-actions">
            {variant === "error" ? (
              <>
                <PrimaryButton onClick={onRetry}>Try Again</PrimaryButton>
                <SecondaryButton to="/">Back to Home</SecondaryButton>
              </>
            ) : (
              <>
                <PrimaryButton to="/">Back to Home</PrimaryButton>
                <SecondaryButton onClick={requestQuickStart}>Start a New Meeting</SecondaryButton>
              </>
            )}
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
