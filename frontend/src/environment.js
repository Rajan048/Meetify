// Set REACT_APP_API_URL in frontend/.env for a deployed API (e.g. https://your-api.onrender.com).
// Defaults to the local backend so `npm start` works with the server on port 8000.
const server = process.env.REACT_APP_API_URL || "http://localhost:8000";

export default server;