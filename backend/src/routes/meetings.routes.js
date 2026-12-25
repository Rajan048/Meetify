import { Router } from "express";
import {
  createGuestMeetingHandler,
  getGuestMeetingHandler,
  joinGuestMeetingHandler,
  guestRateLimit,
} from "../controllers/guestHandlers.js";

const router = Router();

router.post("/guest", guestRateLimit, createGuestMeetingHandler);
router.get("/:code", guestRateLimit, getGuestMeetingHandler);
router.post("/:code/join", guestRateLimit, joinGuestMeetingHandler);

export default router;
