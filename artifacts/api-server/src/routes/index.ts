import { Router, type IRouter } from "express";
import healthRouter from "./health";
import complaintsRouter from "./complaints";
import aiRouter from "./ai";

const router: IRouter = Router();

router.use(healthRouter);
router.use(complaintsRouter);
router.use(aiRouter);

export default router;
