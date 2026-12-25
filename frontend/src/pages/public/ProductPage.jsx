import React from "react";
import VideocamOutlinedIcon from "@mui/icons-material/VideocamOutlined";
import ChatBubbleOutlineIcon from "@mui/icons-material/ChatBubbleOutline";
import ScreenShareOutlinedIcon from "@mui/icons-material/ScreenShareOutlined";
import HistoryIcon from "@mui/icons-material/History";
import LinkOutlinedIcon from "@mui/icons-material/LinkOutlined";
import DevicesOutlinedIcon from "@mui/icons-material/DevicesOutlined";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PrimaryButton from "../../components/public/PrimaryButton";
import SecondaryButton from "../../components/public/SecondaryButton";
import SectionHeading from "../../components/public/SectionHeading";

const capabilities = [
  { icon: <LinkOutlinedIcon />, title: "Room-code joining", desc: "Create a meeting by picking a code and sharing it. Guests and teammates join the same room in seconds." },
  { icon: <VideocamOutlinedIcon />, title: "Real-time video & audio", desc: "Meet face-to-face with browser-based video and audio controls you can toggle at any time." },
  { icon: <ChatBubbleOutlineIcon />, title: "Built-in chat", desc: "Send messages during the call so links, notes, and quick thoughts never get lost." },
  { icon: <ScreenShareOutlinedIcon />, title: "Screen sharing", desc: "Share your screen when you need to present, demo, or walk through something together." },
  { icon: <HistoryIcon />, title: "Personal meeting history", desc: "Signed-in users can see recent meeting codes on their dashboard and jump back in fast." },
  { icon: <DevicesOutlinedIcon />, title: "Works across devices", desc: "Meetify runs in modern browsers on desktop and mobile, so you can join from where you are." },
];

export default function ProductPage() {
  return (
    <>
      <section className="page-hero">
        <div className="page-hero-inner centered">
          <span className="eyebrow">The Meetify product</span>
          <h1>Meetings that feel simple from start to finish</h1>
          <p>
            Meetify is a lightweight video conferencing app built for real conversations. 
            Create a room, invite others with a code, and collaborate with video, chat, and screen sharing.
          </p>
          <div className="page-hero-actions">
            <PrimaryButton to="/auth">Create a Free Account</PrimaryButton>
            <SecondaryButton to="/features">Explore Features</SecondaryButton>
          </div>
        </div>
      </section>

      <section className="section-pad white-band">
        <div className="section-inner split">
          <div className="split-media">
            <div className="split-media-card">
              <img src="/preview-meeting.svg" alt="Meetify meeting interface preview" />
            </div>
          </div>
          <div className="split-copy">
            <span className="section-kicker">Built for everyday meetings</span>
            <h2>One clean place to connect</h2>
            <p>
              Meetify removes the friction from video calls. Instead of juggling tools, you get a focused space 
              for the things that actually matter: seeing each other, talking clearly, and sharing your work.
            </p>
            <ul className="check-list">
              {[
                "Browser-based meetings with no install required",
                "Simple room codes for easy joining",
                "Video, audio, chat, and screen sharing in one room",
                "Dashboard and history for signed-in users",
              ].map((item) => (
                <li key={item}><span className="check"><CheckCircleIcon fontSize="small" /></span><span>{item}</span></li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="section-pad muted-band">
        <div className="section-inner">
          <SectionHeading
            kicker="What you can do"
            title="Practical tools, thoughtfully packaged"
            description="Every feature in Meetify supports a smoother meeting experience."
            align="center"
          />
          <div className="feature-grid">
            {capabilities.map((c) => (
              <div className="feature-card" key={c.title}>
                <div className="feature-icon">{c.icon}</div>
                <h3>{c.title}</h3>
                <p>{c.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="cta-band">
        <div className="cta-band-inner">
          <h2>See how simple meetings can be</h2>
          <p>Join Meetify today and bring your conversations into a cleaner, more human space.</p>
          <div className="cta-band-actions">
            <PrimaryButton to="/auth">Get Started</PrimaryButton>
            <SecondaryButton to="/contact" className="on-dark">Contact Us</SecondaryButton>
          </div>
        </div>
      </section>
    </>
  );
}
