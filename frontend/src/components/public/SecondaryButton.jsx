import React from "react";
import { Link } from "react-router-dom";

export default function SecondaryButton({ to, children, onClick, type = "button", className = "" }) {
  const cls = `btn-secondary ${className}`.trim();
  if (to) return <Link to={to} className={cls}>{children}</Link>;
  return <button type={type} className={cls} onClick={onClick}>{children}</button>;
}
