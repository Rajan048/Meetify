# Meetify

Meetify is a real-time video meeting application built with React, Node.js, Express, MongoDB, Socket.IO, and WebRTC.

## Features

- Instant guest meetings
- Meeting invitation links and room-code joining
- Passcode-protected meetings
- Waiting-room controls
- Live participant video and audio
- Screen sharing
- Camera and microphone controls
- In-meeting chat
- Host participant controls
- Meeting history for authenticated users
- STUN-based peer-to-peer WebRTC connections

## Technology

- Frontend: React
- Backend: Node.js and Express
- Database: MongoDB
- Real-time signaling: Socket.IO
- Media transport: WebRTC peer-to-peer mesh
- ICE configuration: STUN-only

## Project Structure

```text
Meetify/
├── frontend/       React application
├── backend/        Express API and Socket.IO server
├── render.yaml     Render deployment blueprint
└── README.md
```

## Local Development

### Backend

Create `backend/.env` using `backend/.env.example` and provide valid environment values.

```powershell
cd backend
npm install
npm start
```

The backend runs on `http://localhost:8000` by default.

### Frontend

```powershell
cd frontend
npm install
npm start
```

Create `frontend/.env.local` for local environment overrides if needed:

```text
REACT_APP_API_URL=http://localhost:8000
REACT_APP_APP_URL=http://localhost:3000
```

The React development server normally runs on `http://localhost:3000`.

## Production URLs

- Frontend: `https://meetify-vfsr.onrender.com`
- Backend: `https://meetifybackend-ijmk.onrender.com`

## Frontend Environment Variables

Configure these on the frontend Static Site:

```text
REACT_APP_API_URL=https://meetifybackend-ijmk.onrender.com
REACT_APP_APP_URL=https://meetify-vfsr.onrender.com
```

## Backend Environment Variables

```text
MONGO_CONN=<MongoDB connection string>
CLIENT_ORIGIN=https://meetify-vfsr.onrender.com
GUEST_CREDENTIAL_SECRET=<secret used to sign temporary guest credentials>
RESEND_API_KEY=<Resend API key>
RESEND_FROM_EMAIL=<verified sender or onboarding sender>
CONTACT_EMAIL=<contact recipient>
```

## Render Deployment

The repository includes `render.yaml` for the backend and frontend services.

The frontend Static Site requires these rewrite rules:

```text
/api/*         -> https://meetifybackend-ijmk.onrender.com/api/*
/socket.io/*   -> https://meetifybackend-ijmk.onrender.com/socket.io/*
/*             -> /index.html
```

The final `/* → /index.html` rewrite is required for direct invitation URLs and browser refreshes.

## Meeting Links

Meeting invitation links use the format:

```text
https://meetify-vfsr.onrender.com/<meeting-code>
```

The frontend extracts the code, and the backend validates that the meeting exists and is still active.

## Important Architecture Notes

- TURN/SFU infrastructure is not used.
- Meetings use STUN-only peer-to-peer WebRTC.
- Socket.IO is used for signaling and room events.
- API routes must remain ahead of any Express SPA fallback.
- The frontend SPA rewrite must not replace API or Socket.IO routes.

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE).
