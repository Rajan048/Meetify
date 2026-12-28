import { Router } from "express";
import { addToHistory, deleteAccount, getCurrentUser, getUserHistory, login, register } from "../controllers/user.controller.js";

const router = Router();

router.route("/me").get(getCurrentUser);
router.route("/login").post(login);
router.route("/register").post(register);
router.route("/add_to_activity").post(addToHistory);
router.route("/get_all_activity").get(getUserHistory);
router.route("/delete_account").post(deleteAccount);

export default router;