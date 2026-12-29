import React from "react";
import IconButton from "@mui/material/IconButton";
import CloseIcon from "@mui/icons-material/Close";
import MicIcon from "@mui/icons-material/Mic";
import MicOffIcon from "@mui/icons-material/MicOff";
import VideocamIcon from "@mui/icons-material/Videocam";
import VideocamOffIcon from "@mui/icons-material/VideocamOff";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import CheckIcon from "@mui/icons-material/Check";
import CallEndIcon from "@mui/icons-material/CallEnd";
import PersonRemoveIcon from "@mui/icons-material/PersonRemove";
import { getInitials, streamHasEnabledAudio, streamHasEnabledVideo } from "./meetingUtils";
import styles from "../../styles/videoComponent.module.css";

export default function ParticipantsPanel({
  isHost,
  participants,
  waitingList,
  selfSocketId,
  selfName,
  selfAudioOn,
  selfVideoOn,
  videos,
  inviteLink,
  inviteCopied,
  onCopyLink,
  onEndMeeting,
  onRemoveParticipant,
  onApproveGuest,
  onDenyGuest,
  onClose,
  showOverlay = false,
}) {
  const mediaFor = (socketId) => videos.find((v) => v.socketId === socketId);

  return (
    <aside
      className={`${styles.panel}${showOverlay ? ` ${styles.panelOverlay}` : ""}`}
      aria-label="Participants"
    >
      <div className={styles.panelHeader}>
        <div>
          <h2 className={styles.panelTitle}>Participants</h2>
          <span className={styles.panelSubtitle}>{participants.length} in this meeting</span>
        </div>
        <IconButton size="small" onClick={onClose} aria-label="Close participants panel" className={styles.panelClose}>
          <CloseIcon sx={{ fontSize: 18 }} />
        </IconButton>
      </div>

      <div className={styles.panelBody}>
        <ul className={styles.participantList}>
          {participants.map((p) => {
            const isSelf = p.socketId === selfSocketId;
            const remote = isSelf ? null : mediaFor(p.socketId);
            const stream = isSelf ? window.localStream : remote?.stream;
            // Prefer confirmed received track state; fall back to signaling state only
            // before media has arrived.
            const micOn = isSelf
              ? selfAudioOn
              : remote?.audioEnabled !== undefined
                ? !!remote.audioEnabled
                : p.micEnabled !== undefined
                  ? !!p.micEnabled
                  : streamHasEnabledAudio(stream);
            const camOn = isSelf
              ? selfVideoOn
              : remote?.videoEnabled !== undefined
                ? !!remote.videoEnabled
                : p.video !== undefined
                  ? !!p.video
                  : streamHasEnabledVideo(stream);
            return (
              <li className={styles.participantRow} key={p.socketId}>
                <div className={styles.participantAvatarSmall} aria-hidden="true">
                  {getInitials(isSelf ? (selfName || "You") : (p.name || "Guest"))}
                </div>
                <div className={styles.participantInfo}>
                  <span className={styles.participantName}>
                    {isSelf ? `${selfName || "You"} (You)` : (p.name || "Guest")}
                  </span>
                  <span className={styles.participantStatus}>
                    {micOn ? "Mic on" : "Muted"} · {camOn ? "Camera on" : "Camera off"}
                  </span>
                </div>
                <div className={styles.participantIndicators}>
                  {p.role === "host" ? <span className={styles.hostBadge}>Host</span> : null}
                  <span className={styles.mediaDot} title={micOn ? "Microphone on" : "Microphone muted"}>
                    {micOn ? <MicIcon sx={{ fontSize: 15 }} /> : <MicOffIcon sx={{ fontSize: 15 }} />}
                  </span>
                  <span className={styles.mediaDot} title={camOn ? "Camera on" : "Camera off"}>
                    {camOn ? <VideocamIcon sx={{ fontSize: 15 }} /> : <VideocamOffIcon sx={{ fontSize: 15 }} />}
                  </span>
                </div>
                {isHost && !isSelf ? (
                  <button
                    type="button"
                    className={styles.removeBtn}
                    onClick={() => onRemoveParticipant(p.socketId)}
                    aria-label={`Remove ${p.name || "Guest"}`}
                    title="Remove participant"
                  >
                    <PersonRemoveIcon sx={{ fontSize: 18 }} />
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>

        {isHost && waitingList.length > 0 ? (
          <div className={styles.waitingSection}>
            <h3 className={styles.sectionHeading}>Waiting room ({waitingList.length})</h3>
            {waitingList.map((w) => (
              <div className={styles.waitingRow} key={w.socketId}>
                <div className={styles.participantAvatarSmall} aria-hidden="true">
                  {getInitials(w.name || "Guest")}
                </div>
                <span className={styles.participantName}>{w.name || "Guest"}</span>
                <div className={styles.waitingActions}>
                  <button type="button" className={styles.admitBtn} onClick={() => onApproveGuest(w.socketId)}>
                    Admit
                  </button>
                  <button type="button" className={styles.denyBtn} onClick={() => onDenyGuest(w.socketId)}>
                    Deny
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {isHost ? (
        <div className={styles.panelFooter}>
          <div className={styles.inviteBox}>
            <span className={styles.inviteLabel}>Meeting invite link</span>
            <span className={styles.inviteLink} title={inviteLink}>{inviteLink}</span>
          </div>
          <div className={styles.panelActions}>
            <button type="button" className={styles.copyBtn} onClick={onCopyLink}>
              {inviteCopied ? <CheckIcon sx={{ fontSize: 17 }} /> : <ContentCopyIcon sx={{ fontSize: 17 }} />}
              {inviteCopied ? "Copied" : "Copy link"}
            </button>
            <button type="button" className={styles.endBtn} onClick={onEndMeeting}>
              <CallEndIcon sx={{ fontSize: 17 }} />
              End meeting
            </button>
          </div>
        </div>
      ) : null}
    </aside>
  );
}
