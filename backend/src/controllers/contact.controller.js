const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const rateLimitWindowMs = 15 * 60 * 1000;
const maxRequestsPerWindow = 5;
const allowedCategories = new Set(["General question", "Technical support", "Billing", "Feedback", "Partnership", "Other"]);
const requestsByIp = new Map();

const getText = (value) => (typeof value === "string" ? value.trim() : "");

const contact = async (req, res) => {
  const { name, email, subject, category, message, contact_check: contactCheck } = req.body || {};

  // Never report success for honeypot submissions; no message is sent to Resend.
  if (getText(contactCheck)) {
    return res.status(400).json({ message: "Please check the form and try again." });
  }

  const normalized = {
    name: getText(name),
    email: getText(email).toLowerCase(),
    subject: getText(subject),
    category: getText(category),
    message: getText(message),
  };

  if (
    normalized.name.length < 2 || normalized.name.length > 120
    || normalized.email.length > 254 || !emailPattern.test(normalized.email)
    || normalized.subject.length < 2 || normalized.subject.length > 160
    || !allowedCategories.has(normalized.category)
    || normalized.message.length < 5 || normalized.message.length > 5000
  ) {
    return res.status(400).json({ message: "Please check the form fields and try again." });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  const to = process.env.CONTACT_EMAIL;
  if (!apiKey || !from || !to) {
    return res.status(503).json({ message: "Contact form email is not configured yet. Please try again later." });
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: normalized.email,
        subject: `[Meetify Contact] [${normalized.category}] ${normalized.subject.replace(/[\r\n]+/g, " ")}`,
        text: [
          `Name: ${normalized.name}`,
          `Email: ${normalized.email}`,
          `Category: ${normalized.category}`,
          `Subject: ${normalized.subject}`,
          "",
          "Message:",
          normalized.message,
        ].join("\n"),
      }),
      signal: AbortSignal.timeout(12000),
    });

    if (!response.ok) {
      let providerError = null;
      try {
        providerError = await response.json();
      } catch {
        // Some provider failures return an empty or non-JSON response.
      }
      // Log only provider status/type; never log addresses, message content, or credentials.
      console.error("Resend contact email failed", response.status, providerError?.name || "provider_error");
      if (response.status === 401) {
        return res.status(503).json({ message: "The email service could not authenticate. Please contact the site administrator." });
      }
      if (response.status === 403) {
        return res.status(503).json({
          message: "Resend is restricting this sender or recipient. With its testing sender, CONTACT_EMAIL must be an allowed Resend account recipient; otherwise verify a sending domain.",
        });
      }
      return res.status(502).json({ message: "The email service rejected the message. Please try again later." });
    }

    return res.status(202).json({
      success: true,
      message: "Thanks—your message has been sent.",
    });
  } catch (error) {
    console.error("Contact email request failed", error?.name || "UnknownError");
    return res.status(502).json({ message: "We couldn't send your message right now. Please try again shortly." });
  }
};

const contactRateLimit = (req, res, next) => {
  const now = Date.now();
  const key = req.ip || "unknown";
  const current = requestsByIp.get(key);
  if (!current || now - current.startedAt >= rateLimitWindowMs) {
    requestsByIp.set(key, { startedAt: now, count: 1 });
    return next();
  }
  if (current.count >= maxRequestsPerWindow) {
    return res.status(429).json({ message: "Too many messages. Please wait a little before trying again." });
  }
  current.count += 1;
  return next();
};

export { contact, contactRateLimit };
