import React, { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import PublicNavbar from "./PublicNavbar";
import PublicFooter from "./PublicFooter";
import "../../styles/public.css";

export default function PublicLayout({ children }) {
  const { pathname } = useLocation();

  useEffect(() => {
    // Prevent the browser from restoring a previous scroll offset on public route changes,
    // and override the global CSS smooth scroll so a fresh page opens at the very top immediately.
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
    const root = document.documentElement;
    const previousBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    window.scrollTo(0, 0);
    root.style.scrollBehavior = previousBehavior;
  }, [pathname]);

  return (
    <div className="public-site">
      <PublicNavbar />
      <main className="public-main">
        {children || <Outlet />}
      </main>
      <PublicFooter />
    </div>
  );
}
