import express from "express";
import dotenv from "dotenv";
dotenv.config();

import { createServer } from "node:http";

import mongoose from "mongoose";
import { connectToSocket } from "./controllers/socketManager.js";
import cors from "cors";
import path from "node:path";
import fs from "node:fs";
import userRoutes from "./routes/users.routes.js";
import meetingRoutes from "./routes/meetings.routes.js";
import contactRoutes from "./routes/contact.routes.js";

const app = express();
const server = createServer(app);
const io = connectToSocket(server);

// The app runs behind one ingress proxy in production (Render); use the real client IP for rate limits.
app.set("trust proxy", 1);
app.set("port", process.env.PORT || 8000);

const allowedOrigins = String(process.env.CLIENT_ORIGIN || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(null, false);
    }
  },
  credentials: true,
}));
app.use(express.json({ limit: "40kb" }));
app.use(express.urlencoded({ extended: true, limit: "40kb" }));

app.use("/api/v1/users", userRoutes);
app.use("/api/v1/meetings", meetingRoutes);
app.use("/api/v1/contact", contactRoutes);

app.get("/api/v1/health", (_req, res) => res.json({ ok: true }));

// Optional unified deployment: set FRONTEND_DIST_PATH=/absolute/path/to/frontend/build.
// API routes are registered first, then only non-API GET requests receive the SPA fallback.
const frontendDist = process.env.FRONTEND_DIST_PATH
  ? path.resolve(process.env.FRONTEND_DIST_PATH)
  : null;

if (frontendDist && fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist, { index: "index.html", fallthrough: true }));
  app.get("/{*splat}", (req, res, next) => {
    if (req.path.startsWith("/api/")) return next();
    return res.sendFile(path.join(frontendDist, "index.html"));
  });
}

const start = async () => {
  try {
    const connectionDb = await mongoose.connect(process.env.MONGO_CONN);
    console.log(`MONGO Connected DB Host : ${connectionDb.connection.host}`);

    server.listen(app.get("port"), () => {
      console.log("Listening on port", app.get("port"));
    });
  } catch (error) {
    console.error("DB ERROR:", error);
  }
};

start();
