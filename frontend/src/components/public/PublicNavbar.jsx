import React, { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import MenuIcon from "@mui/icons-material/Menu";
import CloseIcon from "@mui/icons-material/Close";
import BrandLink from "./BrandLink";

const navItems = [
  { label: "Home", to: "/" },
  { label: "Product", to: "/product" },
  { label: "Features", to: "/features" },
  { label: "About", to: "/about" },
  { label: "Contact", to: "/contact" },
];

export default function PublicNavbar() {
  const [open, setOpen] = useState(false);

  const close = () => setOpen(false);
  const isHome = (to) => to === "/";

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
          <Link to="/auth" className="public-nav-login" onClick={close}>Log in</Link>
          <Link to="/auth" className="public-nav-cta" onClick={close}>Get Started</Link>
        </div>
      </div>
    </nav>
  );
}
