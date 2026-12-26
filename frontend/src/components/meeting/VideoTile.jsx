import React from "react";
import MicOffIcon from "@mui/icons-material/MicOff";
import { getInitials, streamHasEnabledVideo } from "./meetingUtils";
import styles from "../../styles/videoComponent.module.css";

const VIDEO_ICON = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polygon points="23 7 16 12 23 17 23 7" /><rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
  </svg>
);

export default function VideoTile({
  name = "Participant",
  stream,
  isSelf = false,
  isHost = false,
  micOn = true,
  speaking = false,
  sharing = false,
  videoEnabled,
  className = "",
  videoRef,
}) {
  const hasVideo = videoEnabled !== undefined
    ? !!videoEnabled
    : streamHasEnabledVideo(stream);
  const initials = getInitials(name);
  const classes = [
    styles.videoTile,
    isSelf ? styles.selfViewWrap : "",
    sharing ? styles.sharingTile : "",
    speaking ? styles.speakingTile : "",
    className,
  ].filter(Boolean).join(" ");

  return (
    <div className={classes} data-speaking={speaking ? "true" : undefined}>
      <video
        ref={videoRef}
        autoPlay
        muted={isSelf}
        playsInline
        className={hasVideo ? styles.activeVideo : styles.hiddenVideo}
      />
      {!hasVideo ? (
        <div className={styles.avatarStage} aria-hidden="true">
          <div className={styles.participantAvatar}>{initials}</div>
          <span className={styles.cameraOffHint}>{VIDEO_ICON} Camera off</span>
        </div>
      ) : null}
      <div className={styles.tileFooter}>
        <span className={styles.tileLabel}>
          <span className={styles.tileName}>{isSelf ? "You" : name}</span>
          {isHost ? <span className={styles.tileHost}>Host</span> : null}
          {sharing ? <span className={styles.tileSharing}>Presenting</span> : null}
        </span>
        {!micOn ? (
          <span className={styles.tileMuted} title="Microphone muted" aria-label="Microphone muted">
            <MicOffIcon sx={{ fontSize: 15 }} />
          </span>
        ) : null}
      </div>
      {speaking ? <span className={styles.speakingRing} aria-hidden="true" /> : null}
    </div>
  );
}
