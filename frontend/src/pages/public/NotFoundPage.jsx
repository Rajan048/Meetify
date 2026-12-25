import React from "react";
import PrimaryButton from "../../components/public/PrimaryButton";
import SecondaryButton from "../../components/public/SecondaryButton";

export default function NotFoundPage() {
  return (
    <div className="notfound">
      <div className="notfound-inner">
        <div className="notfound-code">404</div>
        <h1>Page not found</h1>
        <p>
          The page you're looking for doesn't exist or may have been moved. 
          If you were trying to join a meeting, check the meeting code and try again.
        </p>
        <div className="notfound-actions">
          <PrimaryButton to="/">Go to Home</PrimaryButton>
          <SecondaryButton to="/contact">Contact Support</SecondaryButton>
        </div>
      </div>
    </div>
  );
}
