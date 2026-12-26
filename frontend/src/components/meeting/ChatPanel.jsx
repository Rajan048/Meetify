import React, { useEffect, useRef } from "react";
import IconButton from "@mui/material/IconButton";
import CloseIcon from "@mui/icons-material/Close";
import SendIcon from "@mui/icons-material/Send";
import { formatMessageTime, getInitials } from "./meetingUtils";
import styles from "../../styles/videoComponent.module.css";

export default function ChatPanel({
  messages,
  message,
  username,
  onMessageChange,
  onSend,
  onKeyDown,
  onClose,
  showOverlay = false,
}) {
  const scrollRef = useRef(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  return (
    <aside
      className={`${styles.panel} ${styles.chatPanel}${showOverlay ? ` ${styles.panelOverlay}` : ""}`}
      role="dialog"
      aria-label="Meeting chat"
    >
      <div className={styles.panelHeader}>
        <div>
          <h2 className={styles.panelTitle}>Chat</h2>
          <span className={styles.panelSubtitle}>Messages to everyone</span>
        </div>
        <IconButton size="small" onClick={onClose} aria-label="Close chat" className={styles.panelClose}>
          <CloseIcon sx={{ fontSize: 18 }} />
        </IconButton>
      </div>

      <div className={styles.chatMessages} ref={scrollRef}>
        {messages.length ? (
          messages.map((item, index) => {
            const own = item.sender === username;
            return (
              <div className={`${styles.chatRow}${own ? ` ${styles.chatRowOwn}` : ""}`} key={index}>
                {!own ? (
                  <div className={styles.chatAvatar} aria-hidden="true">
                    {getInitials(item.sender)}
                  </div>
                ) : null}
                <div className={styles.chatBubbleGroup}>
                  <div className={styles.chatMeta}>
                    <span className={styles.chatSender}>{own ? "You" : item.sender}</span>
                    <span className={styles.chatTime}>{formatMessageTime(item.timestamp)}</span>
                  </div>
                  <div className={`${styles.chatBubble}${own ? ` ${styles.chatBubbleOwn}` : ""}`}>
                    {item.data}
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className={styles.chatEmpty}>
            <div className={styles.chatEmptyIcon} aria-hidden="true">
              <SendIcon sx={{ fontSize: 22 }} />
            </div>
            <p className={styles.chatEmptyTitle}>No messages yet</p>
            <p className={styles.chatEmptyText}>Say hello to everyone in the meeting.</p>
          </div>
        )}
      </div>

      <form
        className={styles.chatComposer}
        onSubmit={(e) => {
          e.preventDefault();
          onSend();
        }}
      >
        <input
          type="text"
          value={message}
          onChange={(e) => onMessageChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Type a message…"
          aria-label="Type a message"
          className={styles.chatInput}
          autoComplete="off"
        />
        <button
          type="submit"
          className={styles.chatSend}
          disabled={!message.trim()}
          aria-label="Send message"
          title="Send message"
        >
          <SendIcon sx={{ fontSize: 18 }} />
        </button>
      </form>
    </aside>
  );
}
