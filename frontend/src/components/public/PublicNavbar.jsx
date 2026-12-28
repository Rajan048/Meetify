import React, { useContext, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import AccountCircleOutlinedIcon from "@mui/icons-material/AccountCircleOutlined";
import { AuthContext } from "../../contexts/AuthContext";
import MenuIcon from "@mui/icons-material/Menu";
import CloseIcon from "@mui/icons-material/Close";
import BrandLink from "./BrandLink";
import QuickStartModal, { QuickStartButton, useQuickStartControl } from "./QuickStartModal";

const navItems = [
  { label: "Home", to: "/" },
  { label: "Product", to: "/product" },
  { label: "Features", to: "/features" },
  { label: "About", to: "/about" },
  { label: "Contact", to: "/contact" },
];

export default function PublicNavbar() {
  const [open, setOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const { open: promptOpen, openModal, closeModal: closePrompt } = useQuickStartControl();
  const { isAuthenticated, authReady, clearAuthenticatedSession } = useContext(AuthContext);
  const { pathname } = useLocation();
  // Quick Start is guest-only and only promoted on the homepage. Waiting for
  // authReady prevents a brief incorrect appearance before auth is resolved.
  const canUseQuickStart = authReady && isAuthenticated === false;
  const showQuickStart = canUseQuickStart && pathname === "/";
  const navigate = useNavigate();
  const links = isAuthenticated
    ? [...navItems, { label: "Dashboard", to: "/home" }, { label: "Meeting History", to: "/history" }]
    : navItems;

  const close = () => setOpen(false);
  const logout = () => {
    clearAuthenticatedSession();
    setAccountOpen(false);
    close();
    navigate("/", { replace: true });
  };
  const isHome = (to) => to === "/";

  return (
    <nav className="public-nav">
      <div className="public-nav-inner">
        <BrandLink src="/brand.svg" className="public-brand" onClick={close} />

        <ul className="public-nav-links">
          {links.map((item) => (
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
          {!isAuthenticated ? <Link to="/auth" className="public-nav-login">Log in</Link> : null}
          {showQuickStart ? <QuickStartButton onClick={openModal} /> : null}
          {!isAuthenticated ? (
            <Link to="/auth" className="public-nav-cta">Get Started</Link>
          ) : (
            <div className="public-account-menu">
              <button
                type="button"
                className="public-account-trigger"
                aria-expanded={accountOpen}
                aria-haspopup="true"
                onClick={() => setAccountOpen((value) => !value)}
              >
                <AccountCircleOutlinedIcon fontSize="small" />
                <span>Account</span>
              </button>
              {accountOpen ? (
                <div className="public-account-dropdown">
                  <Link to="/home" onClick={() => setAccountOpen(false)}>Dashboard</Link>
                  <Link to="/history" onClick={() => setAccountOpen(false)}>Meeting History</Link>
                  <button type="button" onClick={logout}>Log out</button>
                </div>
              ) : null}
            </div>
          )}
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
          {links.map((item) => (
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
          {showQuickStart ? <QuickStartButton onClick={() => { close(); openModal(); }} /> : null}
          {!isAuthenticated ? (
            <>
              <Link to="/auth" className="public-nav-login" onClick={close}>Log in</Link>
              <Link to="/auth" className="public-nav-cta" onClick={close}>Get Started</Link>
            </>
          ) : (
            <button type="button" className="public-nav-login" onClick={logout}>Log out</button>
          )}
        </div>
      </div>

      <QuickStartModal open={promptOpen} onClose={closePrompt} />
    </nav>
  );
}
