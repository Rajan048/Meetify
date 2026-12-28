import { Router } from "express";
import { contact, contactRateLimit } from "../controllers/contact.controller.js";

const router = Router();
router.post("/", contactRateLimit, contact);

export default router;
