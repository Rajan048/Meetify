import React from "react";
import "../App.css";
import { Link, useNavigate } from "react-router-dom";

export default function LandingPage() {
  const router = useNavigate();

  return (
    <div
      className="landingPageContainer"
      style={{
        background:
          'linear-gradient(135deg, rgba(13,27,42,0.25) 0%, rgba(29,53,87,0.15) 100%), url("/background.png") no-repeat center 70% / cover',
      }}
    >
      <nav>
        <div className="navHeader">
          <Link to="/">
            <img src="/brand-light.svg" alt="Meetify" />
          </Link>
        </div>

        <div className="navlist">
          <p className="landing-nav-link" onClick={() => router("/random")}>
            Join as guest
          </p>
          <p className="landing-nav-link" onClick={() => router("/auth")}>
            Register
          </p>
          <div
            className="landing-nav-cta"
            onClick={() => router("/auth")}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") router("/auth");
            }}
          >
            <p>Log in</p>
          </div>
        </div>
      </nav>

      <div className="landingMainContainer">
        <div className="landing-hero-text">
          <h1>
            <span style={{ color: "#2563EB" }}>Connect</span> with people who
            matter
          </h1>
          <p className="landing-tagline">
            Crisp video, simple rooms, and chat — Meetify keeps your calls
            feeling human.
          </p>
          <div className="landing-cta" role="presentation">
            <Link to="/auth">Get started</Link>
          </div>
        </div>

        <div className="landing-hero-art">
          <img src="/mobile.png" alt="Meetify on mobile" />
        </div>
      </div>
    </div>
  );
}
