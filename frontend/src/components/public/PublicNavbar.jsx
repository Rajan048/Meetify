import React, { useCallback, useEffect, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import MenuIcon from "@mui/icons-material/Menu";
import CloseIcon from "@mui/icons-material/Close";
import VideocamOutlinedIcon from "@mui/icons-material/VideocamOutlined";
import BrandLink from "./BrandLink";
import QuickStartModal from "./QuickStartModal";
import { QUICK_START_EVENT } from "./MeetingStatusPage";

const navItems = [
  { label: "Home", to: "/" },
  { label: "Product", to: "/product" },
  { label: "Features", to: "/features" },
  { label: "About", to: "/about" },
  { label: "Contact", to: "/contact" },
];

export default function PublicNavbar() {
  const [open, setOpen] = useState(false);
  const [promptOpen, setPromptOpen] = useState(false);

  const close = () => setOpen(false);
  const closePrompt = useCallback(() => setPromptOpen(false), []);
  const isHome = (to) => to === "/";

  useEffect(() => {
    const openQuickStart = () => {
      close();
      setPromptOpen(true);
    };
    window.addEventListener(QUICK_START_EVENT, openQuickStart);
    return () => window.removeEventListener(QUICK_START_EVENT, openQuickStart);
  }, []);

  return (
    <nav className="public-nav">
      <div className="public-nav-inner">
        <BrandLink src="/brand.svg" className="public-brand" onClick={close} />

        <ul className="public-nav-links">
          {navItems.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={isHome(item.to)}
                className={({ isActive }) => "public-nav-link" + (isActive ? " active" : "")}
              >
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>

        <div className="public-nav-actions">
          <Link to="/auth" className="public-nav-login">Log in</Link>
          <button
            type="button"
            className="public-nav-quickstart"
            onClick={() => setPromptOpen(true)}
          >
            <VideocamOutlinedIcon fontSize="small" />
            <span>Quick Start</span>
          </button>
          <Link to="/auth" className="public-nav-cta">Get Started</Link>
        </div>

        <button
          className="public-nav-toggle"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="public-mobile-menu"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <CloseIcon fontSize="small" /> : <MenuIcon fontSize="small" />}
        </button>
      </div>

      <div id="public-mobile-menu" className={"public-mobile-menu" + (open ? " open" : "")}>
        <ul className="public-mobile-links">
          {navItems.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={isHome(item.to)}
                className={({ isActive }) => "public-nav-link" + (isActive ? " active" : "")}
                onClick={close}
              >
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
        <div className="public-mobile-actions">
          <button
            type="button"
            className="public-nav-quickstart"
            onClick={() => { close(); setPromptOpen(true); }}
          >
            <VideocamOutlinedIcon fontSize="small" />
            <span>Quick Start</span>
          </button>
          <Link to="/auth" className="public-nav-login" onClick={close}>Log in</Link>
          <Link to="/auth" className="public-nav-cta" onClick={close}>Get Started</Link>
        </div>
      </div>

      <QuickStartModal open={promptOpen} onClose={closePrompt} />
    </nav>
  );
}
