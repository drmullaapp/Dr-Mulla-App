import { Router, type IRouter } from "express";
import { generateResponse } from "../services/ai";
import { AiChatBody } from "@workspace/api-zod";

const router: IRouter = Router();

const SYSTEM_PROMPT =
  "You are a helpful AI assistant embedded in a web application. Be concise, clear, and friendly. You can help answer questions about web development, this project, or general topics.";

router.post("/ai/chat", async (req, res) => {
  const parsed = AiChatBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  try {
    const result = await generateResponse(
      parsed.data.messages.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
      { systemPrompt: SYSTEM_PROMPT, maxTokens: 1024 }
    );

    req.log.info({ provider: result.provider, model: result.model }, "ai chat response");
    res.json({ message: { role: "assistant", content: result.content } });
  } catch (err) {
    req.log.error({ err }, "ai chat error");
    res.status(500).json({ error: "Failed to get AI response" });
  }
});

export default router;
