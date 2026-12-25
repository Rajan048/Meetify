import express from "express";
import dotenv from "dotenv";
dotenv.config();

import { createServer } from "node:http";

import mongoose from "mongoose";
import { connectToSocket } from "./controllers/socketManager.js";
import cors from "cors";
import userRoutes from "./routes/users.routes.js";
import meetingRoutes from "./routes/meetings.routes.js";

const app = express();
const server = createServer(app);
const io = connectToSocket(server);

app.set("port", process.env.PORT || 8000);
app.use(cors());
app.use(express.json({ limit: "40kb" }));
app.use(express.urlencoded({ extended: true, limit: "40kb" }));

app.use("/api/v1/users", userRoutes);
app.use("/api/v1/meetings", meetingRoutes);

app.get("/api/v1/health", (_req, res) => res.json({ ok: true }));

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
