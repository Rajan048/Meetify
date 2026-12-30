import React, { useState } from "react";
import MailOutlineIcon from "@mui/icons-material/MailOutline";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import ForumOutlinedIcon from "@mui/icons-material/ForumOutlined";
import SectionHeading from "../../components/public/SectionHeading";

export default function ContactPage() {
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [status, setStatus] = useState("");

  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const onSubmit = (e) => {
    e.preventDefault();
    const subject = encodeURIComponent(form.subject || "Meetify inquiry");
    const body = encodeURIComponent(
      `Name: ${form.name}\nEmail: ${form.email}\n\n${form.message}`
    );
    // Opens the user's mail client with the message prefilled. No backend required.
    window.location.href = `mailto:hello@meetify.app?subject=${subject}&body=${body}`;
    setStatus("Your email client should open with the message ready to send. If it doesn't, you can email us directly at hello@meetify.app.");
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
                  <p><a href="mailto:hello@meetify.app">hello@meetify.app</a></p>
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
                  <p>We typically respond within 1-2 business days.</p>
                </div>
              </div>
            </div>

            <div className="contact-form-card">
              <h2>Send a message</h2>
              <p>Fill out the form below and we'll follow up as soon as we can.</p>

              {status ? <div className="form-status" role="status">{status}</div> : null}

              <form className="contact-form" onSubmit={onSubmit}>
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
                  <label htmlFor="subject">Subject</label>
                  <input id="subject" name="subject" type="text" placeholder="How can we help?" value={form.subject} onChange={onChange} required />
                </div>
                <div className="form-field">
                  <label htmlFor="message">Message</label>
                  <textarea id="message" name="message" placeholder="Tell us a bit more..." value={form.message} onChange={onChange} required />
                </div>
                <div>
                  <button type="submit" className="btn-primary">Send Message</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
