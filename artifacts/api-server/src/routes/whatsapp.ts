import { Router, type IRouter } from "express";
import { generateResponse, type AIMessage } from "../services/ai";
import {
  sendWhatsappMessage,
  buildTwimlResponse,
  normalizeWhatsappNumber,
} from "../services/twilio";
import { getThread, saveThread, getAllThreads } from "../services/supabase";
import { SendWhatsappBody, SendWhatsappResponse } from "@workspace/api-zod";

const router: IRouter = Router();

const MAX_HISTORY = 20;

const WHATSAPP_SYSTEM_PROMPT =
  "You are a helpful AI assistant replying via WhatsApp. Keep replies concise and direct — plain text only, no markdown. You have memory of the conversation so far.";

// ─── Send outbound WhatsApp message ──────────────────────────────────────────

router.post("/whatsapp/send", async (req, res) => {
  const parsed = SendWhatsappBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  try {
    const result = await sendWhatsappMessage(parsed.data.to, parsed.data.message);
    const response = SendWhatsappResponse.parse(result);
    req.log.info({ sid: result.sid }, "whatsapp message sent");
    res.json(response);
  } catch (err) {
    req.log.error({ err }, "twilio send error");
    res.status(500).json({ error: "Failed to send WhatsApp message" });
  }
});

// ─── Incoming WhatsApp webhook (Twilio → AI → reply) ─────────────────────────

router.post("/whatsapp/webhook", async (req, res) => {
  const incomingText: string = req.body?.Body ?? "";
  const from: string = req.body?.From ?? normalizeWhatsappNumber(req.body?.From ?? "");

  req.log.info({ from, body: incomingText }, "incoming whatsapp message");

  const reply = async (text: string) => {
    res.set("Content-Type", "text/xml");
    res.send(buildTwimlResponse(text));
  };

  if (!incomingText.trim()) {
    await reply("Send me a message and I'll do my best to help!");
    return;
  }

  try {
    // Load thread history from Supabase
    const history = await getThread(from);

    const updatedHistory: AIMessage[] = [
      ...history.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
      { role: "user" as const, content: incomingText },
    ].slice(-MAX_HISTORY);

    // Route through AI service layer
    const aiResult = await generateResponse(updatedHistory, {
      systemPrompt: WHATSAPP_SYSTEM_PROMPT,
      maxTokens: 512,
    });

    const finalHistory: AIMessage[] = [
      ...updatedHistory,
      { role: "assistant" as const, content: aiResult.content },
    ].slice(-MAX_HISTORY);

    await saveThread(from, finalHistory.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })));

    req.log.info(
      { from, provider: aiResult.provider, historyLength: finalHistory.length },
      "whatsapp ai reply sent"
    );

    await reply(aiResult.content);
  } catch (err) {
    req.log.error({ err }, "whatsapp webhook error");
    await reply("Something went wrong. Please try again in a moment.");
  }
});

// ─── Admin: list all WhatsApp threads ────────────────────────────────────────

router.get("/whatsapp/threads", async (req, res) => {
  try {
    const threads = await getAllThreads();
    req.log.info({ count: threads.length }, "whatsapp threads fetched");
    res.json({ threads });
  } catch (err) {
    req.log.error({ err }, "failed to fetch whatsapp threads");
    res.status(500).json({ error: "Failed to fetch WhatsApp threads" });
  }
});

export default router;
