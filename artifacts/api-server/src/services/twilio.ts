/**
 * Twilio Service
 *
 * All Twilio / WhatsApp operations go through this module.
 * Never call the Twilio SDK directly in routes.
 */

import twilio from "twilio";
import { config } from "../config";

function getClient() {
  const { accountSid, authToken } = config.twilio;
  if (!accountSid || !authToken) {
    throw new Error(
      "Twilio is not configured. Set TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN."
    );
  }
  return twilio(accountSid, authToken);
}

export function normalizeWhatsappNumber(num: string): string {
  return num.startsWith("whatsapp:") ? num : `whatsapp:${num}`;
}

export type SendResult = { sid: string; status: string };

export async function sendWhatsappMessage(
  to: string,
  body: string
): Promise<SendResult> {
  const client = getClient();
  const from = normalizeWhatsappNumber(config.twilio.whatsappFrom);
  const message = await client.messages.create({
    from,
    to: normalizeWhatsappNumber(to),
    body,
  });
  return { sid: message.sid, status: message.status };
}

export function buildTwimlResponse(text: string): string {
  const safe = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${safe}</Message></Response>`;
}
