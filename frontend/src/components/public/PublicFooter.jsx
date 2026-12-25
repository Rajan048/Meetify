import React from "react";
import { Link } from "react-router-dom";
import BrandLink from "./BrandLink";

export default function PublicFooter() {
  return (
    <footer className="public-footer">
      <div className="public-footer-inner">
        <div className="public-footer-brand">
          <BrandLink src="/brand-light.svg" />
          <p>
            Meetify is a modern video meeting platform for clear, reliable conversations—built for teams, clients, and communities.
          </p>
        </div>

        <div className="public-footer-col">
          <h4>Product</h4>
          <ul>
            <li><Link to="/product">Overview</Link></li>
            <li><Link to="/features">Features</Link></li>
            <li><Link to="/auth">Get started</Link></li>
          </ul>
        </div>

        <div className="public-footer-col">
          <h4>Company</h4>
          <ul>
            <li><Link to="/about">About</Link></li>
            <li><Link to="/contact">Contact</Link></li>
          </ul>
        </div>

        <div className="public-footer-col">
          <h4>Account</h4>
          <ul>
            <li><Link to="/auth">Log in</Link></li>
            <li><Link to="/auth">Sign up</Link></li>
            <li><Link to="/home">Dashboard</Link></li>
          </ul>
        </div>
      </div>

      <div className="public-footer-bottom">
        <span>© {new Date().getFullYear()} Meetify. All rights reserved.</span>
        <span>Clear meetings. Real connection.</span>
      </div>
    </footer>
  );
}
