import React, { useContext, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import VideocamOutlinedIcon from "@mui/icons-material/VideocamOutlined";
import ChatBubbleOutlineIcon from "@mui/icons-material/ChatBubbleOutline";
import ScreenShareOutlinedIcon from "@mui/icons-material/ScreenShareOutlined";
import HistoryIcon from "@mui/icons-material/History";
import SecurityOutlinedIcon from "@mui/icons-material/SecurityOutlined";
import BoltOutlinedIcon from "@mui/icons-material/BoltOutlined";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import KeyboardIcon from "@mui/icons-material/Keyboard";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import PrimaryButton from "../../components/public/PrimaryButton";
import SecondaryButton from "../../components/public/SecondaryButton";
import SectionHeading from "../../components/public/SectionHeading";
import {
  createInstantMeeting,
  extractMeetingCode,
  getMeetingInfo,
  joinMeetingAsGuest,
} from "../../utils/guestMeeting";
import { storeGuestRoomSession } from "../../utils/useGuestQuickStart";
import { AuthContext } from "../../contexts/AuthContext";
import MeetingNotice from "../../components/MeetingNotice";
import AuthenticatedMeetingSection from "../../components/public/AuthenticatedMeetingSection";

const features = [
  { icon: <VideocamOutlinedIcon />, title: "Browser video meetings", desc: "Join video calls directly in your browser—no downloads or plugins required." },
  { icon: <ChatBubbleOutlineIcon />, title: "In-meeting chat", desc: "Send messages to everyone in the room during your conversation." },
  { icon: <ScreenShareOutlinedIcon />, title: "Screen sharing", desc: "Share your screen with one click for demos, reviews, and walkthroughs." },
  { icon: <HistoryIcon />, title: "Meeting history", desc: "Signed-in users can revisit recent meeting codes from their dashboard." },
  { icon: <SecurityOutlinedIcon />, title: "Private room controls", desc: "Instant meetings use unpredictable room codes, with optional passcodes and waiting room approval." },
  { icon: <BoltOutlinedIcon />, title: "Fast to join", desc: "Guests start or join with a display name, while registered users get a personal dashboard." },
];

const steps = [
  { num: "1", title: "Start or join instantly", desc: "Create an instant meeting as a guest, or paste an invitation link or meeting code—no account required." },
  { num: "2", title: "Share your room link", desc: "Send the meeting link or code to others so they can join the same room from their browser." },
  { num: "3", title: "Meet with confidence", desc: "Use video, chat, and screen sharing, with host controls for removing participants and ending the meeting." },
];

export default function HomePage() {
  const navigate = useNavigate();
  const { isAuthenticated, authReady, userData, addToUserHistory } = useContext(AuthContext);
  // Wait for authReady so neither guest nor authenticated meeting UI flashes
  // before the user's session and profile are resolved.
  const showRegistration = authReady && isAuthenticated === false;
  const showAuthenticated = authReady && isAuthenticated === true;
  const sessionToken = showAuthenticated ? localStorage.getItem("token") : "";
  const [startName, setStartName] = useState("");
  const [startPasscode, setStartPasscode] = useState("");
  const [waitingRoomEnabled, setWaitingRoomEnabled] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [joinName, setJoinName] = useState("");
  const [joinPasscode, setJoinPasscode] = useState("");
  const [requiresPasscode, setRequiresPasscode] = useState(false);
  const [busyStart, setBusyStart] = useState(false);
  const [busyJoin, setBusyJoin] = useState(false);
  const [startError, setStartError] = useState("");
  const [joinError, setJoinError] = useState("");

  const passcodeLength = startPasscode.trim().length;
  const canStart = useMemo(
    () => startName.trim().length >= 2 && (passcodeLength === 0 || passcodeLength >= 4) && !busyStart,
    [startName, passcodeLength, busyStart]
  );
  const canJoin = useMemo(
    () => joinCode.trim().length >= 3 && joinName.trim().length >= 2 && !busyJoin,
    [joinCode, joinName, busyJoin]
  );

  const goToRoom = (data, extra = {}) => {
    const session = storeGuestRoomSession(data);
    navigate(`/${data.meetingCode}`, { state: { guestSession: session, ...extra } });
  };

  const handleStartInstant = async (e) => {
    e.preventDefault();
    setStartError("");
    if (startName.trim().length < 2) {
      setStartError("Please enter your display name (at least 2 characters).");
      return;
    }
    setBusyStart(true);
    try {
      const data = await createInstantMeeting(startName.trim(), {
        passcode: startPasscode.trim(),
        waitingRoomEnabled,
      });
      goToRoom(data, { instant: true });
    } catch (err) {
      setStartError(
        !err?.response
          ? "Unable to reach the meeting service. Please check your connection and try again."
          : err.response?.data?.message || "Could not start an instant meeting. Please try again."
      );
    } finally {
      setBusyStart(false);
    }
  };

  const handleJoinMeeting = async (e) => {
    e.preventDefault();
    setJoinError("");
    const code = extractMeetingCode(joinCode);
    if (!code) {
      setJoinError("Enter a valid meeting code or invitation link.");
      return;
    }
    if (joinName.trim().length < 2) {
      setJoinError("Please enter your display name (at least 2 characters).");
      return;
    }
    setBusyJoin(true);
    try {
      const info = await getMeetingInfo(code);
      setRequiresPasscode(!!info.requiresPasscode);
      const data = await joinMeetingAsGuest(code, joinName.trim(), joinPasscode.trim());
      goToRoom(data);
    } catch (err) {
      const status = err?.response?.status;
      const msg = err?.response?.data?.message;
      if (status === 410) {
        setJoinError("This meeting has expired. Ask the host to start a new one.");
      } else if (status === 401) {
        setRequiresPasscode(true);
        setJoinError("Incorrect meeting passcode. Please try again.");
      } else if (status === 404 || status === 400) {
        setJoinError("We could not find an active meeting with that code. Check the code and try again.");
      } else if (!err?.response) {
        setJoinError("Unable to reach the meeting service. Please check your connection and try again.");
      } else {
        setJoinError(msg || "Unable to join this meeting. Check the code and try again.");
      }
    } finally {
      setBusyJoin(false);
    }
  };

  return (
    <>
      <MeetingNotice />
      <section className="hero">
        <div className="hero-inner">
          <div className="hero-copy">
            <span className="eyebrow">Video meetings, simplified</span>
            <h1>
              Connect with the people who <span className="accent">matter most.</span>
            </h1>
            <p className="lead">
              Meetify brings crisp video, real-time chat, and easy screen sharing into one clean workspace.
              {showRegistration
                ? " Start an instant meeting as a guest, join with a code, or create an account for a personalized experience."
                : showAuthenticated
                  ? " Generate a meeting as the host, or join with a code or invitation link."
                  : ""}
            </p>

            <div className="hero-trust">
              <span><span className="dot" /> No account required for guests</span>
              <span><span className="dot" /> Works in your browser</span>
              <span><span className="dot" /> Private room links</span>
            </div>
          </div>

          <div className="hero-visual">
            <div className="hero-visual-card">
              <img
                src="/preview-meeting.svg"
                alt="Meetify meeting interface with video tiles, host controls, and call toolbar"
                width="1200"
                height="750"
              />
            </div>
          </div>
        </div>

        {showAuthenticated ? (
          <AuthenticatedMeetingSection
            profileName={userData?.name || ""}
            token={sessionToken}
            addToUserHistory={addToUserHistory}
          />
        ) : showRegistration ? (
        <div
          className="hero-quickstart"
          id="quick-start"
          aria-label="Quick start options"
        >
          {/* Option 1: Start Instant Meeting */}
          <div className="quickstart-card quickstart-primary">
            <div className="quickstart-head">
              <span className="quickstart-icon"><VideocamOutlinedIcon fontSize="small" /></span>
              <div>
                <h2 className="quickstart-title">Start Instant Meeting</h2>
                <p className="quickstart-sub">No account required.</p>
              </div>
            </div>
            <form className="quickstart-form" onSubmit={handleStartInstant}>
              <div className="qs-field">
                <label className="qs-label" htmlFor="start-name">Your display name</label>
                <input
                  id="start-name"
                  className="qs-input"
                  type="text"
                  placeholder="Enter your name"
                  value={startName}
                  onChange={(e) => setStartName(e.target.value)}
                  autoComplete="name"
                  maxLength={60}
                  required
                />
              </div>
              <div className="qs-field">
                <label className="qs-label" htmlFor="start-passcode">
                  Meeting passcode <span className="qs-optional">(optional)</span>
                </label>
                <input
                  id="start-passcode"
                  className="qs-input"
                  type="text"
                  placeholder="4–32 characters"
                  value={startPasscode}
                  onChange={(e) => setStartPasscode(e.target.value)}
                  autoComplete="off"
                  maxLength={32}
                />
              </div>
              <details className="qs-advanced">
                <summary>Advanced settings</summary>
                <label className="qs-check">
                  <input
                    type="checkbox"
                    checked={waitingRoomEnabled}
                    onChange={(e) => setWaitingRoomEnabled(e.target.checked)}
                  />
                  <span>Admit guests from waiting room</span>
                </label>
              </details>
              <div className="qs-bottom">
                {startError ? <div className="qs-error" role="alert">{startError}</div> : null}
                <button type="submit" className="btn-primary qs-submit" disabled={!canStart}>
                  <VideocamOutlinedIcon fontSize="small" />
                  {busyStart ? "Creating meeting..." : "Start Instant Meeting"}
                </button>
              </div>
            </form>
          </div>

          {/* Option 2: Join a Meeting */}
          <div className="quickstart-card">
            <div className="quickstart-head">
              <span className="quickstart-icon"><KeyboardIcon fontSize="small" /></span>
              <div>
                <h2 className="quickstart-title">Join Meeting</h2>
                <p className="quickstart-sub">Enter a meeting code or link.</p>
              </div>
            </div>
            <form className="quickstart-form" onSubmit={handleJoinMeeting}>
              <div className="qs-field">
                <label className="qs-label" htmlFor="join-code">Meeting code or link</label>
                <input
                  id="join-code"
                  className="qs-input"
                  type="text"
                  placeholder="Paste link or enter code"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                  autoComplete="off"
                />
                <p className="qs-helper">Paste an invitation link or enter the meeting code you received.</p>
              </div>
              <div className="qs-field">
                <label className="qs-label" htmlFor="join-name">Your display name</label>
                <input
                  id="join-name"
                  className="qs-input"
                  type="text"
                  placeholder="Enter your name"
                  value={joinName}
                  onChange={(e) => setJoinName(e.target.value)}
                  autoComplete="name"
                  maxLength={60}
                />
              </div>
              {requiresPasscode ? (
                <div className="qs-field">
                  <label className="qs-label" htmlFor="join-passcode">Meeting passcode</label>
                  <input
                    id="join-passcode"
                    className="qs-input"
                    type="password"
                    placeholder="Enter passcode"
                    value={joinPasscode}
                    onChange={(e) => setJoinPasscode(e.target.value)}
                    autoComplete="off"
                    maxLength={32}
                  />
                </div>
              ) : null}
              <div className="qs-bottom">
                {joinError ? <div className="qs-error" role="alert">{joinError}</div> : null}
                <button type="submit" className="btn-primary qs-submit" disabled={!canJoin}>
                  <ArrowForwardIcon fontSize="small" />
                  {busyJoin ? "Validating meeting..." : "Join Meeting"}
                </button>
              </div>
            </form>
          </div>

          {/* Option 3: Get Started (registered account) — only for logged-out visitors */}
          {showRegistration ? (
            <div className="quickstart-card quickstart-account">
              <div className="quickstart-head">
                <span className="quickstart-icon"><PersonOutlineIcon fontSize="small" /></span>
                <div>
                  <h2 className="quickstart-title">Get Started</h2>
                  <p className="quickstart-sub">Create an account for a personalized experience.</p>
                </div>
              </div>
              <div className="quickstart-form">
                <p className="quickstart-desc">
                  Keep your meetings in one place with a registered account.
                </p>
                <ul className="qs-benefits">
                  <li><CheckCircleIcon fontSize="small" /><span>Save your meeting history</span></li>
                  <li><CheckCircleIcon fontSize="small" /><span>Revisit recent rooms from your dashboard</span></li>
                </ul>
                <div className="qs-bottom">
                  <p className="qs-signin">
                    Already registered? <Link to="/auth" className="hero-account-link">Log in</Link>.
                  </p>
                  <Link to="/auth" className="btn-primary qs-submit">
                    <PersonOutlineIcon fontSize="small" />
                    Create an account
                  </Link>
                </div>
              </div>
            </div>
          ) : null}
        </div>
        ) : null}
      </section>

      <div className="trust-strip">
        <div className="trust-strip-inner">
          <p>Built for the way modern teams connect</p>
          <span className="trust-pill">Remote teams</span>
          <span className="trust-pill">Client calls</span>
          <span className="trust-pill">Online classes</span>
          <span className="trust-pill">Quick check-ins</span>
        </div>
      </div>

      <section className="section-pad white-band" id="features">
        <div className="section-inner">
          <SectionHeading
            kicker="Why Meetify"
            title="Everything you need for a great meeting"
            description="Simple, reliable tools that help you focus on the conversation—not the software."
            align="center"
          />
          <div className="feature-grid">
            {features.map((f) => (
              <div className="feature-card" key={f.title}>
                <div className="feature-icon">{f.icon}</div>
                <h3>{f.title}</h3>
                <p>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section-pad muted-band">
        <div className="section-inner split">
          <div className="split-copy">
            <span className="section-kicker">Designed for clarity</span>
            <h2>A meeting space that gets out of your way</h2>
            <p>
              Meetify is built around the essentials: join fast, communicate clearly, and keep track of where you've been.
              Whether it's a quick sync or a longer discussion, the experience stays calm and focused.
            </p>
            <ul className="check-list">
              {[
                "Start an instant meeting or join with a code",
                "Chat and share your screen without leaving the call",
                "Track recent meetings from your personal dashboard (signed-in users)",
                "Works on desktop and mobile browsers",
              ].map((item) => (
                <li key={item}><span className="check"><CheckCircleIcon fontSize="small" /></span><span>{item}</span></li>
              ))}
            </ul>
          </div>
          <div className="split-media">
            <div className="split-media-card">
              <img src="/mobile.png" alt="Meetify on a mobile device" loading="lazy" />
            </div>
          </div>
        </div>
      </section>

      <section className="section-pad white-band" id="how-it-works">
        <div className="section-inner">
          <SectionHeading
            kicker="How it works"
            title="Up and running in minutes"
            description="Getting started with Meetify is straightforward—no complicated setup."
            align="center"
          />
          <div className="steps-grid">
            {steps.map((s) => (
              <div className="step-card" key={s.num}>
                <div className="step-num">{s.num}</div>
                <h3>{s.title}</h3>
                <p>{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="cta-band">
        <div className="cta-band-inner">
          <h2>Ready to make meetings feel easier?</h2>
          <p>
            {showRegistration
              ? "Start an instant meeting now, or create a free account for a personalized Meetify dashboard."
              : "Generate a meeting now, or open your dashboard to revisit recent meetings."}
          </p>
          <div className="cta-band-actions">
            {showRegistration ? (
              <PrimaryButton to="/auth">Create Free Account</PrimaryButton>
            ) : showAuthenticated ? (
              <PrimaryButton to="/home">Go to Dashboard</PrimaryButton>
            ) : null}
            <SecondaryButton to="/contact" className="on-dark">Talk to Us</SecondaryButton>
          </div>
        </div>
      </section>
    </>
  );
}
