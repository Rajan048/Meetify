import React, { useState } from "react";
import axios from "axios";
import server from "../../environment";
import MailOutlineIcon from "@mui/icons-material/MailOutline";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import ForumOutlinedIcon from "@mui/icons-material/ForumOutlined";

export default function ContactPage() {
  const [form, setForm] = useState({ name: "", email: "", subject: "", category: "", message: "", contact_check: "" });
  const [status, setStatus] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const onChange = (e) => {
    setForm((current) => ({ ...current, [e.target.name]: e.target.value }));
    setStatus(null);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setStatus(null);
    setSubmitting(true);
    try {
      const response = await axios.post(`${server}/api/v1/contact`, form);
      if (response.data?.success !== true || typeof response.data?.message !== "string") {
        setStatus({
          type: "error",
          message: "The contact form is not connected to the email service. Please try again later.",
        });
        return;
      }
      setStatus({ type: "success", message: response.data.message });
      setForm({ name: "", email: "", subject: "", category: "", message: "", contact_check: "" });
    } catch (error) {
      setStatus({
        type: "error",
        message: error?.response?.data?.message || "We couldn't send your message right now. Please try again shortly.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <section className="page-hero">
        <div className="page-hero-inner centered">
          <span className="eyebrow">Contact</span>
          <h1>We'd love to hear from you</h1>
          <p>
            Have a question, feedback, or a partnership idea? Send us a message and we'll get back to you.
          </p>
        </div>
      </section>

      <section className="section-pad white-band">
        <div className="section-inner">
          <div className="contact-layout">
            <div className="contact-info-card">
              <h2>Let's start a conversation</h2>
              <p>
                Whether you're trying Meetify for the first time or already using it for your meetings, we're here to help.
              </p>

              <div className="contact-detail">
                <div className="contact-detail-icon"><MailOutlineIcon /></div>
                <div>
                  <h3>Email us</h3>
                  <p>Send a message through the contact form and we’ll reply to your email address.</p>
                </div>
              </div>

              <div className="contact-detail">
                <div className="contact-detail-icon"><ForumOutlinedIcon /></div>
                <div>
                  <h3>Feedback & support</h3>
                  <p>Questions about meetings, accounts, or features—send them our way.</p>
                </div>
              </div>

              <div className="contact-detail">
                <div className="contact-detail-icon"><AccessTimeIcon /></div>
                <div>
                  <h3>Response time</h3>
                  <p>We typically respond within 1–2 business days.</p>
                </div>
              </div>
            </div>

            <div className="contact-form-card">
              <h2>Send a message</h2>
              <p>Fill out the form below and we'll follow up as soon as we can.</p>

              {status ? (
                <div className={`form-status ${status.type}`} role={status.type === "error" ? "alert" : "status"}>
                  {status.message}
                </div>
              ) : null}

              <form className="contact-form" onSubmit={onSubmit}>
                <div className="contact-form-trap" aria-hidden="true">
                  <input
                    id="contact-check-field"
                    name="contact_check"
                    type="text"
                    aria-label="Leave this field empty"
                    tabIndex={-1}
                    autoComplete="new-password"
                    value={form.contact_check}
                    onChange={onChange}
                  />
                </div>
                <div className="form-row">
                  <div className="form-field">
                    <label htmlFor="name">Full name</label>
                    <input id="name" name="name" type="text" placeholder="Your name" value={form.name} onChange={onChange} required />
                  </div>
                  <div className="form-field">
                    <label htmlFor="email">Email address</label>
                    <input id="email" name="email" type="email" placeholder="you@example.com" value={form.email} onChange={onChange} required />
                  </div>
                </div>
                <div className="form-field">
                  <label htmlFor="category">Category</label>
                  <select id="category" name="category" value={form.category} onChange={onChange} required>
                    <option value="" disabled>Select a category</option>
                    <option value="General question">General question</option>
                    <option value="Technical support">Technical support</option>
                    <option value="Billing">Billing</option>
                    <option value="Feedback">Feedback</option>
                    <option value="Partnership">Partnership</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="subject">Subject</label>
                  <input id="subject" name="subject" type="text" placeholder="How can we help?" value={form.subject} onChange={onChange} required />
                </div>
                <div className="form-field">
                  <label htmlFor="message">Message</label>
                  <textarea id="message" name="message" placeholder="Tell us a bit more..." value={form.message} onChange={onChange} required />
                </div>
                <div>
                  <button type="submit" className="btn-primary" disabled={submitting}>
                    {submitting ? "Sending…" : "Send Message"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
