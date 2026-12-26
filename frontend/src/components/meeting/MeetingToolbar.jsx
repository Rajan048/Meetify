import React from "react";
import IconButton from "@mui/material/IconButton";
import Badge from "@mui/material/Badge";
import Tooltip from "@mui/material/Tooltip";
import MicIcon from "@mui/icons-material/Mic";
import MicOffIcon from "@mui/icons-material/MicOff";
import VideocamIcon from "@mui/icons-material/Videocam";
import VideocamOffIcon from "@mui/icons-material/VideocamOff";
import ScreenShareIcon from "@mui/icons-material/ScreenShare";
import StopScreenShareIcon from "@mui/icons-material/StopScreenShare";
import ChatIcon from "@mui/icons-material/Chat";
import PeopleOutlineIcon from "@mui/icons-material/PeopleOutline";
import CallEndIcon from "@mui/icons-material/CallEnd";
import styles from "../../styles/videoComponent.module.css";

export default function MeetingToolbar({
  audio,
  video,
  screen,
  screenAvailable,
  chatOpen,
  participantsOpen,
  newMessages,
  waitingCount,
  onAudio,
  onVideo,
  onScreen,
  onChat,
  onParticipants,
  onLeave,
}) {
  return (
    <div className={styles.toolbarWrap}>
      <div className={styles.toolbar} role="toolbar" aria-label="Meeting controls">
        <Tooltip title={audio ? "Mute microphone" : "Unmute microphone"} placement="top">
          <IconButton
            className={`${styles.toolBtn}${!audio ? ` ${styles.toolBtnDanger}` : ""}`}
            onClick={onAudio}
            aria-label={audio ? "Mute microphone" : "Unmute microphone"}
            aria-pressed={!audio}
          >
            {audio ? <MicIcon /> : <MicOffIcon />}
          </IconButton>
        </Tooltip>

        <Tooltip title={video ? "Turn camera off" : "Turn camera on"} placement="top">
          <IconButton
            className={`${styles.toolBtn}${!video ? ` ${styles.toolBtnDanger}` : ""}`}
            onClick={onVideo}
            aria-label={video ? "Turn camera off" : "Turn camera on"}
            aria-pressed={!video}
          >
            {video ? <VideocamIcon /> : <VideocamOffIcon />}
          </IconButton>
        </Tooltip>

        {screenAvailable === true ? (
          <Tooltip title={screen ? "Stop sharing screen" : "Share screen"} placement="top">
            <IconButton
              className={`${styles.toolBtn}${screen ? ` ${styles.toolBtnActive}` : ""}`}
              onClick={onScreen}
              aria-label={screen ? "Stop screen sharing" : "Share screen"}
              aria-pressed={!!screen}
            >
              {screen ? <StopScreenShareIcon /> : <ScreenShareIcon />}
            </IconButton>
          </Tooltip>
        ) : null}

        <span className={styles.toolbarDivider} aria-hidden="true" />

        <Tooltip title={chatOpen ? "Close chat" : "Open chat"} placement="top">
          <IconButton
            className={`${styles.toolBtn}${chatOpen ? ` ${styles.toolBtnActive}` : ""}`}
            onClick={onChat}
            aria-label="Toggle chat"
            aria-pressed={chatOpen}
          >
            <Badge badgeContent={newMessages} max={99} color="primary" classes={{ badge: styles.badge }}>
              <ChatIcon />
            </Badge>
          </IconButton>
        </Tooltip>

        <Tooltip title={participantsOpen ? "Close participants" : "Open participants"} placement="top">
          <IconButton
            className={`${styles.toolBtn}${participantsOpen ? ` ${styles.toolBtnActive}` : ""}`}
            onClick={onParticipants}
            aria-label="Toggle participants and host controls"
            aria-pressed={participantsOpen}
          >
            <Badge badgeContent={waitingCount} max={99} color="error" classes={{ badge: styles.badge }}>
              <PeopleOutlineIcon />
            </Badge>
          </IconButton>
        </Tooltip>

        <span className={styles.toolbarDivider} aria-hidden="true" />

        <Tooltip title="Leave meeting" placement="top">
          <IconButton
            className={styles.toolBtnLeave}
            onClick={onLeave}
            aria-label="Leave meeting"
          >
            <CallEndIcon />
          </IconButton>
        </Tooltip>
      </div>
    </div>
  );
}
