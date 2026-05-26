import { Router, type IRouter } from "express";
import healthRouter from "./health";
import siteRouter from "./site";
import aiRouter from "./ai";
import chatRouter from "./chat";
import whatsappRouter from "./whatsapp";
import adminRouter from "./admin";

const router: IRouter = Router();

router.use(healthRouter);
router.use(siteRouter);
router.use(aiRouter);
router.use(chatRouter);
router.use(whatsappRouter);
router.use(adminRouter);

export default router;
