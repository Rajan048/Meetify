import React, { useContext, useState } from "react";
import withAuth from "../utils/withAuth";
import { Link, useNavigate } from "react-router-dom";
import "../App.css";
import { IconButton, TextField, Button, Stack, Typography, Box } from "@mui/material";
import RestoreIcon from "@mui/icons-material/Restore";
import VideoCallOutlinedIcon from "@mui/icons-material/VideoCallOutlined";
import { AuthContext } from "../contexts/AuthContext";

function HomeComponent() {
  const navigate = useNavigate();
  const [meetingCode, setMeetingCode] = useState("");
  const { addToUserHistory } = useContext(AuthContext);

  const handleJoinVideoCall = async () => {
    if (!meetingCode.trim()) return;

    try {
      await addToUserHistory(meetingCode.trim());
      navigate(`/${meetingCode.trim()}`);
    } catch (err) {
      console.error("History save failed", err);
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
        <Link to="/home" aria-label="Meetify Dashboard" className="authenticated-brand-link">
          <img src="/brand-light.svg" alt="Meetify" />
        </Link>

        <Stack direction="row" alignItems="center" spacing={{ xs: 0.5, sm: 1 }}>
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
            onClick={() => {
              localStorage.removeItem("token");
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

      <div className="meetContainer">
        <div className="leftPanel">
          <Typography variant="h1" component="h1" sx={{ fontSize: "inherit" }}>
            Video calls for everyone
          </Typography>
          <Typography variant="body1" component="p" sx={{ mt: 1, mb: 3, color: "text.secondary" }}>
            Start or join a room with a code. Your recent meetings stay in History.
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

          <Box sx={{ mt: 2 }}>
            <Typography variant="caption" color="text.secondary">
              Tip: press Enter after typing a code to join faster.
            </Typography>
          </Box>
        </div>

        <div className="rightPanel">
          <img src="/preview-meeting.svg" alt="Video call illustration" />
        </div>
      </div>
    </div>
  );
}

export default withAuth(HomeComponent);
