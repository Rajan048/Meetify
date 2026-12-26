// Build-time override for split frontend/backend deployments.
// In production, default to same-origin when no override is provided.
// This allows Render static + proxy configurations and reverse-proxy setups.
const configuredServer = String(process.env.REACT_APP_API_URL || "").trim().replace(/\/$/, "");

let server;
if (configuredServer) {
  server = configuredServer;
} else if (typeof window !== "undefined" && window.location.protocol === "https:") {
  server = window.location.origin;
} else if (typeof window !== "undefined" && window.location.hostname !== "localhost") {
  server = window.location.origin;
} else {
  server = "http://localhost:8000";
}

export default server;