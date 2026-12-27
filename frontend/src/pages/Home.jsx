import React, { useContext, useState } from "react";
import withAuth from "../utils/withAuth";
import { Link, useNavigate } from "react-router-dom";
import "../App.css";
import { IconButton, TextField, Button, Stack, Typography, Box } from "@mui/material";
import RestoreIcon from "@mui/icons-material/Restore";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import VideoCallOutlinedIcon from "@mui/icons-material/VideoCallOutlined";
import { AuthContext } from "../contexts/AuthContext";
import { getMeetingInfo } from "../utils/guestMeeting";
import { normalizeMeetingInput, useGuestQuickStart } from "../utils/useGuestQuickStart";
import MeetingNotice from "../components/MeetingNotice";

function HomeComponent() {
  const navigate = useNavigate();
  const [meetingCode, setMeetingCode] = useState("");
  const [joinError, setJoinError] = useState("");
  const [displayName, setDisplayName] = useState("");
  const { addToUserHistory, clearAuthenticatedSession, deleteAccount } = useContext(AuthContext);
  const { startQuickMeeting, busy: creatingMeeting, error: createError, setError: setCreateError } = useGuestQuickStart({
    onNavigateToRoom: (meetingCode) => {
      addToUserHistory(meetingCode).catch(() => {
        // History is supplementary; never block meeting entry.
      });
    },
  });

  const handleCreateMeeting = async () => {
    setCreateError("");
    try {
      await startQuickMeeting({ name: displayName });
    } catch {
      // Error message is set by useGuestQuickStart.
    }
  };

  const handleJoinVideoCall = async () => {
    const code = normalizeMeetingInput(meetingCode);
    if (!code) {
      setJoinError("Enter a valid meeting code or invitation link.");
      return;
    }

    setJoinError("");
    try {
      await getMeetingInfo(code);
      try {
        await addToUserHistory(code);
      } catch (err) {
        console.error("History save failed", err);
      }
      navigate(`/${code}`);
    } catch (err) {
      setJoinError(
        err?.response?.status === 410
          ? "This meeting has ended or expired. Ask the host to start a new one."
          : "We could not find an active meeting with that code. Check the code and try again."
      );
    }
  };

  const handleCodeKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleJoinVideoCall();
    }
  };

  return (
    <div className="home-root">
      <header className="home-nav">
        <Stack className="home-nav-brand-actions" direction="row" alignItems="center" spacing={{ xs: 0.5, sm: 1.5 }}>
          <Link to="/home" aria-label="Meetify Dashboard" className="authenticated-brand-link">
            <img src="/brand-light.svg" alt="Meetify" />
          </Link>
          <Button
            onClick={() => navigate("/")}
            variant="outlined"
            size="small"
            startIcon={<ArrowBackIcon fontSize="small" />}
            title="Return to the public Meetify website"
            aria-label="Back to Website"
            sx={{
              color: "common.white",
              borderColor: "rgba(255,255,255,0.28)",
              minHeight: 40,
              px: { xs: 1, sm: 1.5 },
              whiteSpace: "nowrap",
              textTransform: "none",
              fontWeight: 600,
              fontSize: { xs: "0.76rem", sm: "0.84rem" },
              "&:hover": {
                borderColor: "#93C5FD",
                bgcolor: "rgba(37,99,235,0.14)",
              },
            }}
          >
            Back to Website
          </Button>
        </Stack>

        <Stack className="home-nav-account-actions" direction="row" alignItems="center" spacing={{ xs: 0.5, sm: 1 }}>
          <IconButton
            onClick={() => navigate("/history")}
            sx={{ color: "common.white", minWidth: 44, minHeight: 44 }}
            aria-label="Meeting history"
          >
            <RestoreIcon />
          </IconButton>
          <Typography
            variant="body2"
            sx={{ color: "rgba(255,255,255,0.85)", display: { xs: "none", sm: "block" } }}
          >
            History
          </Typography>

          <Button
            onClick={async () => {
              const confirmed = window.confirm("Delete this account and permanently remove its meeting history?");
              if (!confirmed) return;
              try {
                await deleteAccount();
                navigate("/auth");
              } catch (error) {
                console.error("Account deletion failed", error);
              }
            }}
            variant="text"
            size="small"
            sx={{
              display: { xs: "none", md: "inline-flex" },
              color: "rgba(255,255,255,0.72)",
              minHeight: 40,
              px: 1,
              textTransform: "none",
              "&:hover": { color: "#FFFFFF", bgcolor: "rgba(255,255,255,0.06)" },
            }}
          >
            Delete account
          </Button>
          <Button
            onClick={() => {
              clearAuthenticatedSession();
              navigate("/auth");
            }}
            variant="outlined"
            size="small"
            sx={{
              ml: { xs: 0, sm: 1 },
              minHeight: 40,
              px: { xs: 1.5, sm: 2 },
              color: "common.white",
              borderColor: "rgba(255,255,255,0.35)",
              "&:hover": {
                borderColor: "#FFFFFF",
                bgcolor: "rgba(255,255,255,0.08)",
              },
            }}
          >
            Log out
          </Button>
        </Stack>
      </header>

      <MeetingNotice />

      <div className="meetContainer">
        <div className="leftPanel">
          <Typography variant="h1" component="h1" sx={{ fontSize: "inherit" }}>
            Video calls for everyone
          </Typography>
          <Typography variant="body1" component="p" sx={{ mt: 1, mb: 3, color: "text.secondary" }}>
            Start or join a room with a code. Your recent meetings stay in History.
          </Typography>

          <div className="dashboard-create-section">
            <Typography variant="h2" component="h2" className="dashboard-section-title">
              Create a meeting
            </Typography>
            <Typography variant="body2" component="p" className="dashboard-section-desc">
              Start a new room as host and share the link with your teammates.
            </Typography>
            <div className="joinRow">
              <TextField
                fullWidth
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                label="Your display name"
                placeholder="Enter your name"
                size="medium"
                autoComplete="name"
                inputProps={{ maxLength: 60 }}
              />
              <Button
                variant="contained"
                color="primary"
                size="large"
                onClick={handleCreateMeeting}
                disabled={creatingMeeting || displayName.trim().length < 2}
                startIcon={<VideoCallOutlinedIcon />}
                sx={{ px: 3, minWidth: { xs: "100%", sm: "auto" } }}
              >
                {creatingMeeting ? "Creating meeting..." : "Create Meeting"}
              </Button>
            </div>
            {createError ? (
              <Typography variant="body2" role="alert" sx={{ mt: 1, color: "error.main" }}>
                {createError}
              </Typography>
            ) : null}
          </div>

          <div className="dashboard-join-section">
            <Typography variant="h2" component="h2" className="dashboard-section-title">
              Join a meeting
            </Typography>
            <div className="joinRow">
              <TextField
                fullWidth
                value={meetingCode}
                onChange={(e) => setMeetingCode(e.target.value)}
                onKeyDown={handleCodeKeyDown}
                label="Meeting code"
                placeholder="e.g. team-sync-42"
                size="medium"
                autoComplete="off"
              />
              <Button
                variant="contained"
                color="primary"
                size="large"
                onClick={handleJoinVideoCall}
                startIcon={<VideoCallOutlinedIcon />}
                sx={{ px: 3, minWidth: { xs: "100%", sm: "auto" } }}
              >
                Join
              </Button>
            </div>
          </div>

          {joinError ? (
            <Typography variant="body2" role="alert" sx={{ mt: 1, color: "error.main" }}>
              {joinError}
            </Typography>
          ) : (
            <Box sx={{ mt: 2 }}>
              <Typography variant="caption" color="text.secondary">
                Tip: press Enter after typing a code to join faster.
              </Typography>
            </Box>
          )}
        </div>

        <div className="rightPanel">
          <img src="/preview-meeting.svg" alt="Video call illustration" />
        </div>
      </div>
    </div>
  );
}

export default withAuth(HomeComponent);
