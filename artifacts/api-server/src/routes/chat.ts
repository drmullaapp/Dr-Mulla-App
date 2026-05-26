import { Router, type IRouter } from "express";
import {
  getConversations,
  saveConversation,
} from "../services/supabase";
import { SaveChatHistoryBody, GetChatHistoryResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/chat/history", async (req, res) => {
  try {
    const rows = await getConversations(50);
    const result = GetChatHistoryResponse.parse({
      conversations: rows.map((r) => ({
        id: r.id,
        title: r.title ?? undefined,
        messages: r.messages,
        createdAt: r.created_at,
      })),
    });
    req.log.info({ count: rows.length }, "chat history fetched");
    res.json(result);
  } catch (err) {
    req.log.error({ err }, "failed to fetch chat history");
    res.status(500).json({ error: "Failed to fetch chat history" });
  }
});

router.post("/chat/history", async (req, res) => {
  const parsed = SaveChatHistoryBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  try {
    const row = await saveConversation(
      parsed.data.messages.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
      parsed.data.title
    );
    req.log.info({ id: row.id }, "chat history saved");
    res.status(201).json({
      id: row.id,
      title: row.title ?? undefined,
      messages: row.messages,
      createdAt: row.created_at,
    });
  } catch (err) {
    req.log.error({ err }, "failed to save chat history");
    res.status(500).json({ error: "Failed to save chat history" });
  }
});

export default router;
