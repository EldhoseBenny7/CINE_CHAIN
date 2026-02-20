import express from "express";
import { registerUser, loginUser, logoutUser } from "../controllers/authController.js";
import rateLimit from "../middleware/rateLimiter.js";

const router = express.Router();

router.post("/register", rateLimit, registerUser);
router.post("/login", rateLimit, loginUser);
router.post("/logout", logoutUser);

export default router;
