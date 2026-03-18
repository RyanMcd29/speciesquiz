const SESSION_STORAGE_KEY = "species-trivia-session-id";
const NICKNAME_STORAGE_KEY = "species-trivia-nickname";

export function getOrCreateSessionId() {
  if (typeof window === "undefined") {
    return "";
  }

  const existingSessionId = window.localStorage.getItem(SESSION_STORAGE_KEY);
  if (existingSessionId) {
    return existingSessionId;
  }

  const newSessionId = crypto.randomUUID();
  window.localStorage.setItem(SESSION_STORAGE_KEY, newSessionId);
  return newSessionId;
}

export function getSavedNickname() {
  if (typeof window === "undefined") {
    return "";
  }

  return window.localStorage.getItem(NICKNAME_STORAGE_KEY) ?? "";
}

export function saveNickname(nickname: string) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(NICKNAME_STORAGE_KEY, nickname);
}

export function normalizeRoomCode(value: string) {
  return value.trim().toUpperCase();
}
