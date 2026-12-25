import React from "react";
import VideocamOutlinedIcon from "@mui/icons-material/VideocamOutlined";
import ChatBubbleOutlineIcon from "@mui/icons-material/ChatBubbleOutline";
import ScreenShareOutlinedIcon from "@mui/icons-material/ScreenShareOutlined";
import MicNoneOutlinedIcon from "@mui/icons-material/MicNoneOutlined";
import HistoryIcon from "@mui/icons-material/History";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import DevicesOutlinedIcon from "@mui/icons-material/DevicesOutlined";
import MeetingRoomOutlinedIcon from "@mui/icons-material/MeetingRoomOutlined";
import PrimaryButton from "../../components/public/PrimaryButton";
import SecondaryButton from "../../components/public/SecondaryButton";
import SectionHeading from "../../components/public/SectionHeading";

const core = [
  { icon: <VideocamOutlinedIcon />, title: "Live video calling", desc: "Connect face-to-face in real time with a clean in-call layout that keeps the focus on people." },
  { icon: <MicNoneOutlinedIcon />, title: "Audio & video controls", desc: "Mute your mic or turn your camera off at any moment with simple, always-available controls." },
  { icon: <ChatBubbleOutlineIcon />, title: "Real-time chat", desc: "Message participants during the meeting to share context, links, or quick follow-ups." },
  { icon: <ScreenShareOutlinedIcon />, title: "One-click screen sharing", desc: "Present your screen instantly for demos, lessons, or collaborative reviews." },
  { icon: <MeetingRoomOutlinedIcon />, title: "Easy room codes", desc: "Join by entering a meeting code—no complicated invites or long setup flows." },
  { icon: <GroupsOutlinedIcon />, title: "Guest access", desc: "Let someone join as a guest when they just need to get into the room quickly." },
];

const account = [
  { icon: <LockOutlinedIcon />, title: "Account-based access", desc: "Register and log in to manage your meetings from a personal dashboard." },
  { icon: <HistoryIcon />, title: "Meeting history", desc: "Review recent meeting codes you've joined so you can return to them without searching." },
  { icon: <DevicesOutlinedIcon />, title: "Responsive experience", desc: "A layout that adapts gracefully across desktop, tablet, and mobile screens." },
];

export default function FeaturesPage() {
  return (
    <>
      <section className="page-hero">
        <div className="page-hero-inner centered">
          <span className="eyebrow">Features</span>
          <h1>Powerful essentials for better conversations</h1>
          <p>
            Meetify focuses on the features that make online meetings work—clear communication, easy access, and a calm experience.
          </p>
          <div className="page-hero-actions">
            <PrimaryButton to="/auth">Try Meetify</PrimaryButton>
            <SecondaryButton to="/product">View Product</SecondaryButton>
          </div>
        </div>
      </section>

      <section className="section-pad white-band">
        <div className="section-inner">
          <SectionHeading
            kicker="In the meeting room"
            title="Everything you need, right where you need it"
            description="The core tools for running a smooth video call, built into a single interface."
            align="center"
          />
          <div className="feature-grid">
            {core.map((f) => (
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
        <div className="section-inner">
          <SectionHeading
            kicker="Beyond the call"
            title="A smoother experience around every meeting"
            description="Meetify also helps you get in, get back, and stay organized."
            align="center"
          />
          <div className="feature-grid">
            {account.map((f) => (
              <div className="feature-card" key={f.title}>
                <div className="feature-icon">{f.icon}</div>
                <h3>{f.title}</h3>
                <p>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="cta-band">
        <div className="cta-band-inner">
          <h2>Start meeting with Meetify</h2>
          <p>All the essentials, none of the noise. Create your account and host your next call.</p>
          <div className="cta-band-actions">
            <PrimaryButton to="/auth">Get Started Free</PrimaryButton>
            <SecondaryButton to="/contact" className="on-dark">Get in Touch</SecondaryButton>
          </div>
        </div>
      </section>
    </>
  );
}
