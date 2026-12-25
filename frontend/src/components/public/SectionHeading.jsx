import React from "react";

export default function SectionHeading({ kicker, title, description, align = "left", tone = "light" }) {
  const centered = align === "center" ? " centered" : "";
  const dark = tone === "dark" ? " on-dark" : "";
  return (
    <div className={`section-heading${centered}${dark}`}>
      {kicker ? <span className="section-kicker">{kicker}</span> : null}
      <h2>{title}</h2>
      {description ? <p>{description}</p> : null}
    </div>
  );
}
