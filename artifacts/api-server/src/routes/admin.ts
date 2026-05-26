import { Router, type IRouter } from "express";
import { config } from "../config";
import { getAllThreads, getConversations } from "../services/supabase";

const router: IRouter = Router();

router.get("/admin/status", async (req, res) => {
  try {
    const [threads, conversations] = await Promise.allSettled([
      getAllThreads(),
      getConversations(1),
    ]);

    res.json({
      ai: {
        provider: config.ai.provider,
        model: config.ai.model,
      },
      whatsapp: {
        threadCount:
          threads.status === "fulfilled" ? threads.value.length : null,
        configured: !!config.twilio.accountSid,
      },
      supabase: {
        connected: conversations.status === "fulfilled",
      },
    });
  } catch (err) {
    req.log.error({ err }, "admin status error");
    res.status(500).json({ error: "Failed to fetch admin status" });
  }
});

export default router;
