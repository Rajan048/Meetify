import React from "react";
import { Link, useLocation } from "react-router-dom";

export default function BrandLink({ src, className = "", onClick, ...rest }) {
  const location = useLocation();
  const isHome = location.pathname === "/";

  const handleClick = (event) => {
    if (onClick) onClick(event);
    if (isHome) {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <Link
      to="/"
      className={`brand-link${className ? ` ${className}` : ""}`}
      aria-label="Meetify Home"
      onClick={handleClick}
      {...rest}
    >
      <img src={src} alt="Meetify" />
    </Link>
  );
}
