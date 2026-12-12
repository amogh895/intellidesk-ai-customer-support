const envApiUrl = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL;

const isLocalHost =
  typeof window !== "undefined" &&
  /^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname);

const DEFAULT_PROD_API_URL = "https://intellidesk-ai-customer-support.onrender.com/api";
const DEFAULT_LOCAL_API_URL = "http://localhost:8000/api";

const rawApiUrl = (
  envApiUrl ||
  (isLocalHost ? DEFAULT_LOCAL_API_URL : DEFAULT_PROD_API_URL)
).trim();

if (!envApiUrl) {
  console.warn(
    `[IntelliDesk Config] VITE_API_URL is not set; using fallback backend URL: ${rawApiUrl}`
  );
}

// Strip trailing slashes and ensure '/api' suffix is present
const cleanUrl = rawApiUrl.replace(/\/+$/, "");
export const API_URL = cleanUrl.endsWith("/api") ? cleanUrl : `${cleanUrl}/api`;
export default API_URL;
