# Meetify — Video Calling Web App

A full-stack **video meeting** application with **WebRTC** peer connections, **real-time chat** over **Socket.IO**, and **user authentication** backed by **MongoDB**. Comparable in spirit to a simplified Zoom/Google Meet: users join rooms by URL/code, see each other’s video, and chat in session.

**Repository:** [github.com/Rajan048/Meetify-Video-Call](https://github.com/Rajan048/Meetify-Video-Call)

---

## One-liners for your resume

Use or shorten these bullets on your CV or LinkedIn:

- Built a **real-time video conferencing** web app using **React**, **WebRTC** (`RTCPeerConnection`), and **Socket.IO** for signaling and chat.
- Implemented **REST APIs** with **Node.js** and **Express** for **register/login**, **session tokens**, and **meeting history** persisted in **MongoDB** via **Mongoose**.
- Applied **secure password hashing** with **bcrypt**, **CORS**, and environment-based configuration for **local and deployed** backends.
- Designed a **responsive UI** with **Material UI (MUI)**, shared **theme**, and **React Router** for landing, auth, dashboard, history, and dynamic meeting routes.

---

## Features

| Area | What it does |
|------|----------------|
| **Auth** | Register, login; server issues a random token stored on the user document for subsequent API calls. |
| **Dashboard** | Join a meeting by code; optional save to **history** when logged in. |
| **Video** | Multi-peer WebRTC with a **STUN** server (Google) for NAT traversal; signaling via Socket.IO (`offer` / `answer` / `ICE`). |
| **Chat** | In-meeting chat broadcast to everyone in the same “room” (URL path) on the socket server. |
| **History** | Logged-in users can list past meeting codes (MongoDB). |
| **Guest** | Landing page supports joining without account (guest path) while video still uses the same meeting flow. |

---

## Architecture (high level)

```mermaid
flowchart LR
  subgraph client [React SPA]
    UI[MUI + React Router]
    RTC[WebRTC / RTCPeerConnection]
    SIOc[socket.io-client]
    API[Axios REST]
  end

  subgraph server [Node server]
    HTTP[Express REST]
    WS[Socket.IO on HTTP server]
    SIG[Signaling + chat relay]
  end

  subgraph data [Data]
    DB[(MongoDB)]
  end

  UI --> API
  API --> HTTP
  HTTP --> DB
  RTC <-->|SDP + ICE via Socket.IO| SIG
  SIOc --> WS
  WS --> SIG
  HTTP --> DB
```

- **REST** handles durable data: users, tokens, meeting history.
- **WebRTC** handles media (peer-to-peer); the server does **not** stream video—it only **signals** and relays chat.
- **Socket.IO** shares the same HTTP server as Express (`createServer(app)`), so one process serves both API and websockets.

---

## Tech stack

| Layer | Technologies |
|--------|----------------|
| **Frontend** | React 19, Create React App, React Router 7, MUI 7, Emotion, Axios, socket.io-client |
| **Backend** | Node.js (ES modules), Express 5, Mongoose 9, Socket.IO 4, bcrypt, dotenv, CORS |
| **Database** | MongoDB (connection string via `MONGO_CONN`) |
| **Real-time** | Socket.IO (signaling + chat); WebRTC for A/V |

---

## Project structure

```
Meetify-Video-Call/
├── backend/
│   ├── src/
│   │   ├── app.js                 # Express + HTTP server + Mongo connect
│   │   ├── controllers/
│   │   │   ├── socketManager.js   # Socket.IO: rooms, signaling, chat
│   │   │   └── user.controller.js # login, register, history
│   │   ├── models/                # User, Meeting Mongoose schemas
│   │   └── routes/users.routes.js
│   └── package.json
├── frontend/
│   ├── public/                    # Static assets (images, index.html)
│   ├── src/
│   │   ├── App.js                 # Routes + MUI theme
│   │   ├── contexts/AuthContext.jsx
│   │   ├── pages/                 # Landing, Auth, Home, History, VideoMeet
│   │   ├── theme/muiTheme.js
│   │   └── environment.js         # API base URL
│   └── package.json
└── README.md
```

---

## Prerequisites

- **Node.js** (LTS recommended)
- **MongoDB** (local or Atlas URI)

---

## Environment variables

### Backend (`backend/.env`)

| Variable | Purpose |
|----------|---------|
| `MONGO_CONN` | MongoDB connection string (required) |
| `PORT` | Server port (default **8000** if unset) |

### Frontend (`frontend/.env` — optional)

| Variable | Purpose |
|----------|---------|
| `REACT_APP_API_URL` | API root (e.g. `http://localhost:8000` or your deployed API). If unset, the app defaults to `http://localhost:8000`. |

Create React App only exposes variables prefixed with `REACT_APP_`.

---

## Run locally

**1. Backend**

```bash
cd backend
npm install
# Create backend/.env with MONGO_CONN=...
npm start
# API + Socket.IO: http://localhost:8000
```

**2. Frontend**

```bash
cd frontend
npm install
npm start
# Opens http://localhost:3000
```

**3. Production build (frontend)**

```bash
cd frontend
npm run build
# Output in frontend/build — serve behind any static host; set REACT_APP_API_URL at build time for production API.
```

---

## REST API (summary)

Base path: `/api/v1/users`

| Method | Path | Purpose |
|--------|------|---------|
| `POST` | `/register` | Body: `name`, `username`, `password` |
| `POST` | `/login` | Body: `username`, `password` → returns `token` |
| `GET` | `/get_all_activity?token=...` | List meeting history for user |
| `POST` | `/add_to_activity` | Body: `token`, `meeting_code` — append history |

---

## How signaling and chat work (for interviews)

1. Client opens Socket.IO connection to the same origin as the API.
2. On connect, client emits **`join-call`** with the full page URL; server groups sockets by URL path so everyone in the same “meeting” is in one logical room.
3. **WebRTC**: peers exchange **SDP** (`offer` / `answer`) and **ICE candidates** through **`signal`** events; the server forwards them to the target socket id.
4. **Chat**: client emits **`chat-message`**; server finds the room containing that socket and broadcasts to all peers in that room.
5. **STUN** (`stun:stun.l.google.com:19302`) helps discover public addresses; **TURN** is not configured in this project (see Q&A below).

---

## Interview prep — questions you should be ready for

Study these enough to answer in **30–60 seconds**, with honesty about what this repo does vs. what a production system would add.

### Product & architecture

1. **What did you build?**  
   A browser-based video chat app: users authenticate (optional), join rooms by code/URL, WebRTC connects peers for video/audio, Socket.IO carries signaling and chat; MongoDB stores users and meeting history.

2. **Why both WebRTC and Socket.IO?**  
   WebRTC is for **media** (P2P). Browsers still need a path to exchange session descriptions and ICE candidates—that’s **signaling**. Socket.IO is the signaling channel here and also carries **chat** and **presence-style** events (e.g. user joined/left).

3. **Is video going through your server?**  
   **No** for WebRTC mesh: media flows peer-to-peer (or would flow through TURN if you added it). The server only forwards small signaling messages and chat text.

### WebRTC

4. **What is an ICE candidate?**  
   A network path candidate (IP/port/protocol) the browser tries so two peers can connect through NAT/firewalls.

5. **What is STUN vs TURN?**  
   **STUN** discovers your public address. **TURN** relays traffic when P2P fails (strict NATs). This project uses a public **STUN** server only; **no TURN** means some networks may fail to connect—say you’d add TURN (e.g. Twilio, coturn) for production.

6. **What is SDP?**  
   Session Description Protocol: metadata for the call (codecs, streams). Offers/answers are exchanged before media flows.

### Backend & security

7. **How are passwords stored?**  
   Hashed with **bcrypt** (salt rounds in code); not plain text.

8. **How does “auth” work after login?**  
   Server generates a **random token**, saves it on the user document, returns it to the client; client stores it (e.g. `localStorage`) and sends it as `token` query/body for history APIs. This is **not** JWT—you can describe trade-offs: simple session token in DB vs signed stateless JWT.

9. **What would you improve for production auth?**  
   HTTP-only cookies, JWT or opaque sessions with expiry/refresh, HTTPS everywhere, rate limiting on login, CSRF strategy if using cookies.

### Real-time & scale

10. **How do you scale Socket.IO?**  
    Single server: in-memory maps for rooms. Multiple servers: **Redis adapter** for Socket.IO, sticky sessions, and shared session store; media might move to **SFU** (Selective Forwarding Unit) if you outgrow mesh.

11. **Why might mesh WebRTC not scale to 50 users?**  
    Each client sends video to every other client—CPU and bandwidth grow quickly. Large calls use an **SFU** (e.g. mediasoup, Janus) so each client sends one upstream and the server forwards streams.

### Frontend

12. **How is routing organized?**  
    React Router: static routes for `/`, `/auth`, `/home`, `/history`, and a dynamic `/:url` route for meeting pages (room id in the path).

13. **What is `AuthContext` for?**  
    Centralizes login/register and history API calls via Axios with a shared base URL from `environment.js`.

### DevOps

14. **How do you deploy?**  
    Backend: Node host (Render, Railway, VPS) with `MONGO_CONN` and `PORT`. Frontend: static build with `REACT_APP_API_URL` pointing at the API; enable CORS for that origin on the server.

---

## License

ISC (see `backend/package.json`). Adjust if you add a root license file.

---

## Author

**Rajan Saini** — Meetify / Meetify-Video-Call

If you reuse this README, keep it aligned with the code (versions, env vars, and behavior) whenever you change the project.
