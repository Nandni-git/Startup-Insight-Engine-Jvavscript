import { Router } from "express";
import healthRouter from "./health";
import analysesRouter from "./analyses";
const router = Router();
router.use(healthRouter);
router.use(analysesRouter);
var stdin_default = router;
export {
  stdin_default as default
};
