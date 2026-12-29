import { Server } from "socket.io";
import { Meeting } from "../models/meeting.models.js";
import {
  getMeetingByCode,
  isValidRoomCode,
  normalizeRoomCode,
  verifyGuestCredential,
  isGuestRemoved,
  getMeetingUnavailableReason,
  verifyHostMeetingCredential,
  isMeetingOwner,
  getUserBySessionToken,
} from "./guest.controller.js";

let connections = {};
let messages = {};
let timeOnline = {};
// roomCode -> { hostSocketId, hostToken, participants: Map<socketId, {name, role}> }
let roomMeta = {};
// roomCode -> Map<socketId, { name, payload }>
let waitingRooms = {};
let ioRef = null;
// In-process guard in addition to the database active/endedAt state.
const endedRooms = new Set();

const getRoomCodeFromSocket = (socket) => {
  for (const [room, ids] of Object.entries(connections)) {
    if (ids.includes(socket.id)) return room;
  }
  return null;
};

const emitRoomParticipants = (io, roomCode) => {
  const meta = roomMeta[roomCode];
  if (!meta) return;
  const participants = (connections[roomCode] || []).map((id) => {
    const p = meta.participants.get(id) || { name: "Guest", role: "guest" };
    return { socketId: id, name: p.name, role: p.role };
  });
  io.to(roomCode).emit("room-participants", {
    roomCode,
    hostSocketId: meta.hostSocketId,
    participants,
  });
  io.to(roomCode).emit("waiting-list", {
    roomCode,
    waiting: Array.from(waitingRooms[roomCode]?.values() || []).map((w) => ({
      socketId: w.socketId,
      name: w.name,
    })),
  });
};

const isAuthorizedHostSocket = (socket, meeting, roomCode) => {
  const meta = roomMeta[roomCode];
  if (!meta || meta.hostSocketId !== socket.id) return false;
  if (meeting && meeting.isGuestRoom) {
    return verifyHostMeetingCredential(
      meta.hostToken,
      meeting,
      meta.hostUserId ? { _id: meta.hostUserId } : null
    );
  }
  return true;
};

// Authoritative meeting termination: persist the ended state first, then notify
// every connected socket (including waiting-room sockets) and tear down membership.
export const endMeetingForEveryone = async ({ roomCode, guestToken = null, hostAuthorized = false, user = null }) => {
  const io = ioRef;
  const room = normalizeRoomCode(roomCode || "");
  if (!io || !room) {
    return { ok: false, status: 400, message: "Meeting service unavailable." };
  }

  const meeting = await getMeetingByCode(room);
  if (!meeting) {
    endedRooms.add(room);
    return { ok: false, status: 404, message: "Meeting not found." };
  }
  const credentialAuthorized = verifyHostMeetingCredential(guestToken, meeting, user);
  const ownerSessionAuthorized = !String(guestToken || "").trim() && isMeetingOwner(meeting, user);
  if (!hostAuthorized && !credentialAuthorized && !ownerSessionAuthorized) {
    return { ok: false, status: 403, message: "Only the host can end this meeting." };
  }

  const alreadyEnded = meeting.active === false || !!meeting.endedAt;
  if (!alreadyEnded) {
    const updated = await Meeting.findOneAndUpdate(
      { _id: meeting._id, active: { $ne: false }, endedAt: null },
      { $set: { active: false, endedAt: new Date() } },
      { new: true }
    );
    if (!updated) {
      // Another termination may have won the race; confirm from the database.
      const fresh = await getMeetingByCode(room);
      if (!fresh || (fresh.active !== false && !fresh.endedAt)) {
        return { ok: false, status: 500, message: "Could not end this meeting." };
      }
    }
  }
  endedRooms.add(room);

  const socketIds = new Set();
  (connections[room] || []).forEach((id) => socketIds.add(id));
  (waitingRooms[room]?.keys() || []).forEach((id) => socketIds.add(id));
  const adapterRoom = io.sockets.adapter.rooms.get(room);
  if (adapterRoom) adapterRoom.forEach((id) => socketIds.add(id));

  // Clear room state before emitting so no signaling/chat/media can be routed.
  delete connections[room];
  delete messages[room];
  delete roomMeta[room];
  delete waitingRooms[room];

  const payload = { roomCode: room, message: "The host has ended this meeting." };
  for (const id of socketIds) {
    const target = io.sockets.sockets.get(id);
    if (!target) continue;
    target.emit("meeting-ended", payload);
    target.emit("room-ended", payload); // legacy event alias
    target.leave(room);
    delete timeOnline[id];
    // Allow the notification to flush before closing the socket.
    setTimeout(() => target.disconnect(true), 150);
  }

  return { ok: true, alreadyEnded, message: payload.message };
};

const leaveRoom = (io, socket, roomCode) => {
  if (waitingRooms[roomCode]?.has(socket.id)) {
    waitingRooms[roomCode].delete(socket.id);
    emitRoomParticipants(io, roomCode);
  }
  if (!roomCode || !connections[roomCode]) return;
  const meta = roomMeta[roomCode];

  for (let i = 0; i < connections[roomCode].length; ++i) {
    io.to(connections[roomCode][i]).emit("user-left", socket.id);
  }

  const index = connections[roomCode].indexOf(socket.id);
  if (index !== -1) connections[roomCode].splice(index, 1);

  if (meta) {
    meta.participants.delete(socket.id);
    // Guest room host privileges belong to the creator only; never auto-promote.
    // Legacy rooms keep first-joiner moderation behavior for compatibility.
    if (meta.hostSocketId === socket.id && !meta.isGuestRoom) {
      const nextHost = connections[roomCode][0] || null;
      meta.hostSocketId = nextHost;
      if (nextHost && meta.participants.has(nextHost)) {
        meta.participants.get(nextHost).role = "host";
      }
    } else if (meta.hostSocketId === socket.id) {
      meta.hostSocketId = null;
    }
  }

  socket.leave(roomCode);

  if (connections[roomCode].length === 0) {
    delete connections[roomCode];
    delete messages[roomCode];
    delete roomMeta[roomCode];
    delete waitingRooms[roomCode];
  } else {
    emitRoomParticipants(io, roomCode);
  }
};

const admitSocketToRoom = (io, socket, { roomCode, name, role, meeting, guestToken = null, hostUserId = null }) => {
  if (endedRooms.has(roomCode)) {
    return { ok: false, message: "This meeting has ended." };
  }
  if (connections[roomCode] === undefined) connections[roomCode] = [];
  if (roomMeta[roomCode] === undefined) {
    roomMeta[roomCode] = {
      hostSocketId: null,
      hostToken: null,
      hostUserId: null,
      participants: new Map(),
      isGuestRoom: !!(meeting && meeting.isGuestRoom),
    };
  }

  if (!connections[roomCode].includes(socket.id)) connections[roomCode].push(socket.id);
  socket.join(roomCode);
  timeOnline[socket.id] = new Date();

  if (role === "host") {
    roomMeta[roomCode].hostSocketId = socket.id;
    roomMeta[roomCode].hostToken = guestToken;
    roomMeta[roomCode].hostUserId = hostUserId;
  } else if (!roomMeta[roomCode].hostSocketId && !(meeting && meeting.isGuestRoom)) {
    // Legacy rooms: first joiner becomes host for moderation features only.
    roomMeta[roomCode].hostSocketId = socket.id;
    role = "host";
  }

  roomMeta[roomCode].participants.set(socket.id, { name, role });

  for (let a = 0; a < connections[roomCode].length; a++) {
    io.to(connections[roomCode][a]).emit("user-joined", socket.id, connections[roomCode]);
  }
  emitRoomParticipants(io, roomCode);

  if (messages[roomCode] !== undefined) {
    for (let a = 0; a < messages[roomCode].length; ++a) {
      io.to(socket.id).emit(
        "chat-message",
        messages[roomCode][a]["data"],
        messages[roomCode][a]["sender"],
        messages[roomCode][a]["socket-id-sender"],
        messages[roomCode][a].id,
        messages[roomCode][a].timestamp
      );
    }
  }

  return { ok: true, roomCode, role, hostSocketId: roomMeta[roomCode].hostSocketId };
};

export const connectToSocket = (server) => {
  const allowedOrigins = String(process.env.CLIENT_ORIGIN || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  const io = new Server(server, {
    cors: {
      origin: allowedOrigins.length
        ? (origin, callback) => callback(null, !origin || allowedOrigins.includes(origin))
        : true,
      methods: ["GET", "POST"],
      allowedHeaders: ["*"],
      credentials: true,
    },
    transports: ["websocket", "polling"],
  });
  ioRef = io;

  io.on("connection", (socket) => {
    console.log("Something is connected");

    // Validated join for guests and registered users. Keeps legacy "join-call".
    socket.on("join-room", async (payload = {}, ack) => {
      try {
        const roomCode = normalizeRoomCode(payload.roomCode || "");
        const name = String(payload.name || "").trim().slice(0, 60) || "Guest";
        const guestToken = payload.guestToken ? String(payload.guestToken) : null;
        const userToken = payload.userToken ? String(payload.userToken) : null;
        const user = userToken ? await getUserBySessionToken(userToken) : null;

        if (!isValidRoomCode(roomCode)) {
          return ack && ack({ ok: false, message: "Invalid meeting code." });
        }

        const meeting = await getMeetingByCode(roomCode);
        if (!meeting) {
          return ack && ack({ ok: false, message: "Meeting not found." });
        }
        if (endedRooms.has(roomCode)) {
          return ack && ack({ ok: false, message: "This meeting has ended." });
        }
        const unavailable = getMeetingUnavailableReason(meeting);
        if (unavailable) {
          return ack && ack({ ok: false, message: unavailable });
        }
        if (isGuestRemoved(meeting, name)) {
          return ack && ack({ ok: false, message: "The host has removed you from this meeting." });
        }

        if (meeting && meeting.isGuestRoom) {
          // Only a valid, room-scoped credential issued by the backend can enter.
          if (!guestToken) {
            return ack && ack({ ok: false, message: "A valid meeting invitation is required." });
          }
          const credential = verifyGuestCredential(guestToken, {
            roomCode,
            expiresAt: meeting.expiresAt || undefined,
          });
          if (!credential) {
            return ack && ack({ ok: false, message: "Your meeting credential is invalid or has expired." });
          }

          let role = "guest";
          if (credential.role === "host") {
            if (!verifyHostMeetingCredential(guestToken, meeting, user)) {
              return ack && ack({ ok: false, message: "Only the meeting creator can join as host." });
            }
            role = "host";
          }

          if (meeting.waitingRoomEnabled && role !== "host") {
            if (!waitingRooms[roomCode]) waitingRooms[roomCode] = new Map();
            waitingRooms[roomCode].set(socket.id, { socketId: socket.id, name, role });
            socket.emit("waiting-room", { roomCode, message: "Waiting for host approval." });
            emitRoomParticipants(io, roomCode);
            return ack && ack({ ok: false, waiting: true, message: "Waiting for host approval." });
          }

          return ack && ack(admitSocketToRoom(io, socket, {
            roomCode,
            name,
            role,
            meeting,
            guestToken,
            hostUserId: role === "host" ? (credential.userId || (user ? user._id.toString() : null)) : null,
          }));
        }

        // Registered-user room: preserve open-join behavior for existing rooms.
        return ack && ack(admitSocketToRoom(io, socket, { roomCode, name, role: "participant", meeting }));
      } catch (err) {
        console.error("join-room error", err);
        return ack && ack({ ok: false, message: "Could not join meeting." });
      }
    });

    // Legacy join (kept for backward compatibility with registered-user rooms).
    // Guest rooms cannot be joined this way — they require a validated credential.
    socket.on("join-call", async (path) => {
      const roomCode = normalizeRoomCode(String(path || "").split("/").pop() || path);
      try {
        const meeting = await getMeetingByCode(roomCode);
        if (!meeting) {
          socket.emit("room-error", { roomCode, message: "Meeting not found." });
          return;
        }
        if (meeting.isGuestRoom) {
          socket.emit("room-error", {
            roomCode,
            message: "This meeting requires a valid invitation. Join using the meeting link or code.",
          });
          return;
        }
        if (endedRooms.has(roomCode)) {
          socket.emit("room-error", { roomCode, message: "This meeting has ended." });
          return;
        }
        const unavailable = getMeetingUnavailableReason(meeting);
        if (unavailable) {
          socket.emit("room-error", { roomCode, message: unavailable });
          return;
        }
        const res = admitSocketToRoom(io, socket, { roomCode, name: "Guest", role: "participant", meeting });
        socket.emit("room-joined", res);
      } catch (err) {
        console.error("join-call error", err);
      }
    });

    socket.on("signal", (toId, message) => {
      // Only relay signaling between sockets admitted to the same meeting room.
      const room = getRoomCodeFromSocket(socket);
      const target = io.sockets.sockets.get(String(toId || ""));
      if (!room || !target || getRoomCodeFromSocket(target) !== room) return;
      target.emit("signal", socket.id, message);
    });

    socket.on("media-status", (payload = {}) => {
      const room = getRoomCodeFromSocket(socket);
      if (!room) return;
      io.to(room).emit("media-status", {
        socketId: socket.id,
        videoEnabled: payload.videoEnabled === true,
        audioEnabled: payload.audioEnabled === true,
        screenSharing: payload.screenSharing === true,
      });
    });

    socket.on("screen-share-status", (payload = {}) => {
      const room = getRoomCodeFromSocket(socket);
      if (!room) return;
      io.to(room).emit("screen-share-status", {
        socketId: socket.id,
        sharing: payload.sharing === true,
      });
    });

    socket.on("chat-message", (data, sender, clientMessageId) => {
      const matchingRoom = getRoomCodeFromSocket(socket);
      if (!matchingRoom) return;
      if (messages[matchingRoom] === undefined) messages[matchingRoom] = [];
      const safeSender = String(sender || "Guest").slice(0, 60);
      const safeData = String(data ?? "").trim().slice(0, 2000);
      if (!safeData) return;

      const messageId = String(clientMessageId || "").trim().slice(0, 128)
        || `${socket.id}:${Date.now()}:${Math.random().toString(36).slice(2)}`;

      // Reject duplicate sends/replayed events for the same room/user/message.
      const duplicate = messages[matchingRoom].some((item) => item.id === messageId && item["socket-id-sender"] === socket.id);
      if (duplicate) return;

      const stored = {
        id: messageId,
        sender: safeSender,
        data: safeData,
        timestamp: Date.now(),
        "socket-id-sender": socket.id,
      };
      messages[matchingRoom].push(stored);
      connections[matchingRoom].forEach((elem) => {
        io.to(elem).emit("chat-message", safeData, safeSender, socket.id, messageId, stored.timestamp);
      });
    });

    // Host-only moderation and waiting-room controls
    socket.on("host-approve-guest", async ({ targetSocketId }, ack) => {
      const room = getRoomCodeFromSocket(socket);
      const meta = roomMeta[room];
      if (!meta || meta.hostSocketId !== socket.id) {
        return ack && ack({ ok: false, message: "Only the host can admit guests." });
      }
      const waiting = waitingRooms[room]?.get(targetSocketId);
      const targetSocket = io.sockets.sockets.get(targetSocketId);
      if (!waiting || !targetSocket) {
        return ack && ack({ ok: false, message: "Guest not found in waiting room." });
      }
      waitingRooms[room].delete(targetSocketId);
      const meeting = await getMeetingByCode(room);
      const unavailable = endedRooms.has(room)
        ? "This meeting has ended."
        : getMeetingUnavailableReason(meeting);
      if (unavailable) {
        return ack && ack({ ok: false, message: unavailable });
      }
      targetSocket.emit("waiting-room-approved", { roomCode: room });
      const res = admitSocketToRoom(io, targetSocket, {
        roomCode: room,
        name: waiting.name,
        role: "guest",
        meeting,
      });
      targetSocket.emit("room-joined", res);
      emitRoomParticipants(io, room);
      return ack && ack({ ok: true });
    });

    socket.on("host-deny-guest", ({ targetSocketId }, ack) => {
      const room = getRoomCodeFromSocket(socket);
      const meta = roomMeta[room];
      if (!meta || meta.hostSocketId !== socket.id) {
        return ack && ack({ ok: false, message: "Only the host can deny guests." });
      }
      if (!waitingRooms[room]?.has(targetSocketId)) {
        return ack && ack({ ok: false, message: "Guest not found in waiting room." });
      }
      waitingRooms[room].delete(targetSocketId);
      io.to(targetSocketId).emit("waiting-room-denied", { roomCode: room });
      emitRoomParticipants(io, room);
      return ack && ack({ ok: true });
    });

    socket.on("host-remove-participant", async ({ roomCode, targetSocketId }, ack) => {
      const room = normalizeRoomCode(roomCode || getRoomCodeFromSocket(socket) || "");
      const meta = roomMeta[room];
      if (!meta || meta.hostSocketId !== socket.id) {
        return ack && ack({ ok: false, message: "Only the host can remove participants." });
      }
      if (!targetSocketId || !connections[room]?.includes(targetSocketId)) {
        return ack && ack({ ok: false, message: "Participant not found." });
      }
      if (targetSocketId === socket.id) {
        return ack && ack({ ok: false, message: "Host cannot remove themselves." });
      }
      const removedName = meta.participants.get(targetSocketId)?.name;
      io.to(targetSocketId).emit("removed-by-host", { roomCode: room });
      const targetSocket = io.sockets.sockets.get(targetSocketId);
      if (targetSocket) {
        leaveRoom(io, targetSocket, room);
        targetSocket.disconnect(true);
      }
      if (removedName) {
        try {
          await Meeting.updateOne(
            { meetingCode: room, isGuestRoom: true },
            { $addToSet: { removedGuestNames: removedName } }
          );
        } catch (err) {
          console.error("host-remove-participant update error", err);
        }
      }
      return ack && ack({ ok: true });
    });

    socket.on("end-room", async ({ roomCode }, ack) => {
      const room = normalizeRoomCode(roomCode || getRoomCodeFromSocket(socket) || "");
      try {
        const meeting = await getMeetingByCode(room);
        if (!isAuthorizedHostSocket(socket, meeting, room)) {
          return ack && ack({ ok: false, message: "Only the host can end this meeting." });
        }
        const result = await endMeetingForEveryone({ roomCode: room, hostAuthorized: true });
        return ack && ack(
          result.ok
            ? { ok: true, message: result.message, alreadyEnded: !!result.alreadyEnded }
            : { ok: false, message: result.message }
        );
      } catch (err) {
        console.error("end-room error", err);
        return ack && ack({ ok: false, message: "Could not end this meeting." });
      }
    });

    socket.on("disconnect", () => {
      for (const [k, v] of JSON.parse(JSON.stringify(Object.entries(connections)))) {
        for (let a = 0; a < v.length; ++a) {
          if (v[a] === socket.id) {
            leaveRoom(io, socket, k);
          }
        }
      }
      for (const [k, list] of Object.entries(waitingRooms)) {
        if (list.has(socket.id)) {
          list.delete(socket.id);
          emitRoomParticipants(io, k);
        }
      }
      delete timeOnline[socket.id];
    });
  });

  return io;
};
