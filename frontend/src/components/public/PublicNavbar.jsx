import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import MenuIcon from "@mui/icons-material/Menu";
import CloseIcon from "@mui/icons-material/Close";
import { ChevronDown, History, LayoutDashboard, LogOut } from "lucide-react";
import { AuthContext } from "../../contexts/AuthContext";
import BrandLink from "./BrandLink";
import QuickStartModal, { QuickStartButton, useQuickStartControl } from "./QuickStartModal";

const navItems = [
  { label: "Home", to: "/" },
  { label: "Product", to: "/product" },
  { label: "Features", to: "/features" },
  { label: "About", to: "/about" },
  { label: "Contact", to: "/contact" },
];

function getInitials(name, username) {
  const source = String(name || username || "").trim();
  if (!source) return "";
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    const token = parts[0].replace(/[^A-Za-z0-9]/g, "") || parts[0];
    return token.slice(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function AccountProfile({ profile }) {
  return (
    <div className="public-account-profile">
      <div className="public-account-avatar" aria-hidden="true">{profile.initials}</div>
      <div className="public-account-identity">
        <p className="public-account-name">{profile.name}</p>
        {profile.username ? <p className="public-account-meta">@{profile.username}</p> : null}
        {profile.email ? <p className="public-account-meta public-account-email">{profile.email}</p> : null}
      </div>
    </div>
  );
}

function AccountLinks({ links, onLogout, onNavigate, role = "menuitem" }) {
  return (
    <>
      <div className="public-account-divider" />
      <div className="public-account-links">
        {links.map(({ label, to, icon: Icon }) => (
          <Link key={to} to={to} role={role} className="public-account-item" onClick={onNavigate}>
            <Icon size={16} aria-hidden="true" />
            <span>{label}</span>
          </Link>
        ))}
      </div>
      <div className="public-account-divider" />
      <button type="button" role={role} className="public-account-item public-account-logout" onClick={onLogout}>
        <LogOut size={16} aria-hidden="true" />
        <span>Log out</span>
      </button>
    </>
  );
}

export default function PublicNavbar() {
  const [open, setOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const menuRef = useRef(null);
  const triggerRef = useRef(null);
  const mobileMenuRef = useRef(null);
  const mobileTriggerRef = useRef(null);
  const { open: promptOpen, openModal, closeModal: closePrompt } = useQuickStartControl();
  const { isAuthenticated, authReady, userData, clearAuthenticatedSession } = useContext(AuthContext);
  const { pathname } = useLocation();
  // Quick Start is guest-only and only promoted on the homepage. Waiting for
  // authReady prevents a brief incorrect appearance before auth is resolved.
  const canUseQuickStart = authReady && isAuthenticated === false;
  const showQuickStart = canUseQuickStart && pathname === "/";
  const navigate = useNavigate();

  const close = () => setOpen(false);
  const closeAccount = () => setAccountOpen(false);
  const logout = () => {
    clearAuthenticatedSession();
    closeAccount();
    close();
    navigate("/", { replace: true });
  };
  const isHome = (to) => to === "/";

  const profile = useMemo(() => {
    const username = userData?.username?.trim() || "";
    const name = userData?.name?.trim() || username;
    const email = userData?.email?.trim() || "";
    return {
      name,
      username,
      email,
      initials: getInitials(name, username),
    };
  }, [userData]);

  useEffect(() => {
    if (!accountOpen) return undefined;
    const handlePointer = (event) => {
      const insideAccount = [menuRef.current, triggerRef.current, mobileMenuRef.current, mobileTriggerRef.current]
        .some((element) => element?.contains(event.target));
      if (!insideAccount) setAccountOpen(false);
    };
    const handleKey = (event) => {
      if (event.key === "Escape") {
        setAccountOpen(false);
        (mobileTriggerRef.current?.offsetParent ? mobileTriggerRef.current : triggerRef.current)?.focus();
      }
    };
    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("touchstart", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("touchstart", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [accountOpen]);

  useEffect(() => {
    setAccountOpen(false);
  }, [pathname]);

  const accountLinks = [
    { label: "Dashboard", to: "/home", icon: LayoutDashboard },
    { label: "Meeting History", to: "/history", icon: History },
  ];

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
          {!isAuthenticated ? <Link to="/auth" className="public-nav-login">Log in</Link> : null}
          {showQuickStart ? <QuickStartButton onClick={openModal} /> : null}
          {!isAuthenticated ? (
            <Link to="/auth" className="public-nav-cta">Get Started</Link>
          ) : (
            <div className="public-account-menu">
              <button
                ref={triggerRef}
                type="button"
                className={"public-account-trigger" + (accountOpen ? " open" : "")}
                aria-expanded={accountOpen}
                aria-haspopup="menu"
                aria-label="Open account menu"
                onClick={() => setAccountOpen((value) => !value)}
              >
                <span className="public-account-trigger-avatar" aria-hidden="true">{profile.initials}</span>
                <span className="public-account-trigger-label">Account</span>
                <ChevronDown size={16} className="public-account-chevron" aria-hidden="true" />
              </button>
              {accountOpen ? (
                <div className="public-account-dropdown" ref={menuRef} role="menu" aria-label="Account menu">
                  <div onClick={closeAccount}>
                    <AccountProfile profile={profile} />
                  </div>
                  <AccountLinks links={accountLinks} onLogout={logout} onNavigate={closeAccount} />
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
          {showQuickStart ? <QuickStartButton onClick={() => { close(); openModal(); }} /> : null}
          {!isAuthenticated ? (
            <>
              <Link to="/auth" className="public-nav-login" onClick={close}>Log in</Link>
              <Link to="/auth" className="public-nav-cta" onClick={close}>Get Started</Link>
            </>
          ) : (
            <div className="public-mobile-account">
              <button
                ref={mobileTriggerRef}
                type="button"
                className={"public-account-trigger public-mobile-account-trigger" + (accountOpen ? " open" : "")}
                aria-expanded={accountOpen}
                aria-haspopup="menu"
                aria-label="Open account menu"
                onClick={() => setAccountOpen((value) => !value)}
              >
                <span className="public-account-trigger-avatar" aria-hidden="true">{profile.initials}</span>
                <span className="public-account-trigger-label">Account</span>
                <ChevronDown size={16} className="public-account-chevron" aria-hidden="true" />
              </button>
              {accountOpen ? (
                <div className="public-mobile-account-panel" ref={mobileMenuRef} role="menu" aria-label="Account menu">
                  <AccountProfile profile={profile} />
                  <AccountLinks links={accountLinks} onLogout={logout} onNavigate={() => { closeAccount(); close(); }} />
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>

      <QuickStartModal open={promptOpen} onClose={closePrompt} />
    </nav>
  );
}