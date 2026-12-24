// src/utils/brevoMailer.js
const axios = require("axios");

const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";

function parseEmailAddress(raw) {
  if (!raw) {
    return {
      name: process.env.BREVO_SENDER_NAME || "Junior Master BD",
      email: process.env.BREVO_SENDER_EMAIL || "noreply@juniormasterbd.com",
    };
  }
  if (typeof raw === "object" && raw.email) return raw;
  const str = String(raw).trim();
  const match = str.match(/^(.+?)\s*<([^>]+)>$/);
  if (match) {
    return { name: match[1].trim().replace(/^["']|["']$/g, ""), email: match[2].trim() };
  }
  return { name: process.env.BREVO_SENDER_NAME || "Junior Master BD", email: str };
}

function normalizeRecipients(to) {
  const list = Array.isArray(to) ? to : [to];
  return list
    .filter(Boolean)
    .map((item) => {
      if (typeof item === "object" && item.email) return item;
      return { email: String(item).trim() };
    });
}

async function sendEmail({ from, to, subject, html, text, replyTo, attachments }) {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey || apiKey === "your_brevo_api_key") {
    throw new Error("BREVO_API_KEY is not configured in environment variables");
  }

  const sender = parseEmailAddress(from);
  const recipients = normalizeRecipients(to);

  if (recipients.length === 0) {
    throw new Error("At least one recipient email is required");
  }

  const payload = {
    sender,
    to: recipients,
    subject: subject || "Notification from Junior Master BD",
    ...(html ? { htmlContent: html } : {}),
    ...(text ? { textContent: text } : {}),
  };

  if (replyTo) {
    payload.replyTo = parseEmailAddress(replyTo);
  }

  if (Array.isArray(attachments) && attachments.length > 0) {
    payload.attachment = attachments
      .filter((att) => att && (att.filename || att.name) && att.content)
      .map((att) => ({
        name: att.filename || att.name,
        content: Buffer.isBuffer(att.content)
          ? att.content.toString("base64")
          : String(att.content),
      }));
  }

  try {
    const response = await axios.post(BREVO_API_URL, payload, {
      headers: {
        "api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      timeout: 20000,
    });

    return {
      id: response.data?.messageId || null,
      messageId: response.data?.messageId || null,
      data: response.data,
    };
  } catch (err) {
    const detail = err.response?.data?.message || err.response?.data || err.message;
    console.error("Brevo email send error:", detail);
    throw new Error(typeof detail === "string" ? detail : JSON.stringify(detail));
  }
}

module.exports = {
  sendEmail,
  emails: {
    send: sendEmail,
  },
};
