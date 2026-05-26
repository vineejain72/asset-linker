import { Router, type IRouter } from "express";
import healthRouter from "./health";
import careerRouter from "./career";
import privacyRouter from "./privacy";

const router: IRouter = Router();

router.use(healthRouter);
router.use(careerRouter);
router.use(privacyRouter);

export default router;
