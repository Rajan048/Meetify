import React from "react";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import BoltOutlinedIcon from "@mui/icons-material/BoltOutlined";
import PeopleOutlineIcon from "@mui/icons-material/PeopleOutline";
import PrimaryButton from "../../components/public/PrimaryButton";
import SecondaryButton from "../../components/public/SecondaryButton";
import SectionHeading from "../../components/public/SectionHeading";

const values = [
  { icon: <FavoriteBorderIcon />, title: "Human first", desc: "Technology should make conversations feel closer, not more complicated." },
  { icon: <VisibilityOutlinedIcon />, title: "Clarity over clutter", desc: "We focus on the essentials so every meeting feels calm and purposeful." },
  { icon: <BoltOutlinedIcon />, title: "Simple by design", desc: "From joining a room to sharing your screen, the experience should be quick and intuitive." },
  { icon: <PeopleOutlineIcon />, title: "Built for connection", desc: "Meetify exists to help people show up, collaborate, and stay in sync—wherever they are." },
];

export default function AboutPage() {
  return (
    <>
      <section className="page-hero">
        <div className="page-hero-inner">
          <span className="eyebrow">About Meetify</span>
          <h1>Making online meetings feel more human</h1>
          <p>
            Meetify was created with a simple belief: video calls should be easy to join, easy to use, and easy to trust. 
            We build a focused meeting experience that helps people connect without the noise.
          </p>
        </div>
      </section>

      <section className="section-pad white-band">
        <div className="section-inner">
          <SectionHeading
            kicker="Our story"
            title="A simpler way to meet"
            description="Meetify started as a practical answer to a common problem—too many meetings feel harder than they should."
            align="center"
          />
          <div className="about-grid">
            <div className="about-card">
              <h3>The problem we saw</h3>
              <p>
                Joining a call shouldn't require a checklist. People need a fast, dependable way to meet, share ideas, and move forward together.
              </p>
            </div>
            <div className="about-card">
              <h3>What we built</h3>
              <p>
                Meetify brings video, chat, screen sharing, and simple room codes into one browser-based experience that feels approachable for everyone.
              </p>
            </div>
            <div className="about-card">
              <h3>Where we're headed</h3>
              <p>
                We're focused on making Meetify a reliable, polished place for everyday conversations—from quick check-ins to meaningful collaborations.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="section-pad muted-band">
        <div className="section-inner split">
          <div className="split-copy">
            <span className="section-kicker">Our mission</span>
            <h2>Help people connect with confidence</h2>
            <p>
              We believe the best tools are the ones you don't have to think about. Meetify is designed to stay out of the way 
              so you can focus on the people on the other side of the screen.
            </p>
            <p>
              Every detail—from the join flow to the in-call controls—is shaped around clarity, comfort, and trust.
            </p>
          </div>
          <div className="split-media">
            <div className="split-media-card">
              <img src="/mobile.png" alt="Meetify mobile experience" />
            </div>
          </div>
        </div>
      </section>

      <section className="section-pad white-band">
        <div className="section-inner">
          <SectionHeading
            kicker="What we value"
            title="The principles behind Meetify"
            description="These values guide how we design the product and the experience around it."
            align="center"
          />
          <div className="values-list">
            {values.map((v) => (
              <div className="value-item" key={v.title}>
                <div className="value-icon">{v.icon}</div>
                <div>
                  <h3>{v.title}</h3>
                  <p>{v.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="cta-band">
        <div className="cta-band-inner">
          <h2>Be part of the Meetify experience</h2>
          <p>Start a meeting today and see how simple online connection can feel.</p>
          <div className="cta-band-actions">
            <PrimaryButton to="/auth">Get Started</PrimaryButton>
            <SecondaryButton to="/contact" className="on-dark">Contact Us</SecondaryButton>
          </div>
        </div>
      </section>
    </>
  );
}
