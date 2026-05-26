import { Router, type IRouter } from "express";
import { GetSiteInfoResponse, GetSiteStatsResponse } from "@workspace/api-zod";

const router: IRouter = Router();

const startTime = Date.now();
let requestsServed = 0;

router.use((_req, _res, next) => {
  requestsServed++;
  next();
});

router.get("/site/info", (req, res) => {
  const data = GetSiteInfoResponse.parse({
    name: "My Node.js Website",
    tagline: "Fast, modern, and built with Node.js + React",
    description:
      "A full-stack web application powered by Express 5, React, and TypeScript. This site demonstrates a clean contract-first API design using OpenAPI and real-time data from the backend.",
    version: "1.0.0",
  });
  req.log.info("site info requested");
  res.json(data);
});

router.get("/site/stats", (req, res) => {
  const uptimeSeconds = Math.floor((Date.now() - startTime) / 1000);
  const data = GetSiteStatsResponse.parse({
    uptime: uptimeSeconds,
    requestsServed,
    serverTime: new Date().toISOString(),
  });
  req.log.info("site stats requested");
  res.json(data);
});

export default router;
