import { createHmac, timingSafeEqual } from "node:crypto";

export const ADMIN_COOKIE_NAME = "portfolio_admin";
export const ADMIN_SESSION_SECONDS = 8 * 60 * 60;

function configuredPin(): string {
  if (process.env.ADMIN_PIN) return process.env.ADMIN_PIN;
  return process.env.NODE_ENV === "development" ? "170330" : "";
}

function sessionSecret(): string {
  if (process.env.ADMIN_API_SECRET) return process.env.ADMIN_API_SECRET;
  return process.env.NODE_ENV === "development" ? "local-admin-api-secret" : "";
}

function safeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return (
    leftBuffer.length === rightBuffer.length &&
    timingSafeEqual(leftBuffer, rightBuffer)
  );
}

function sign(expiresAt: string): string {
  return createHmac("sha256", sessionSecret())
    .update(expiresAt)
    .digest("base64url");
}

export function isAdminConfigured(): boolean {
  return Boolean(configuredPin() && sessionSecret());
}

export function verifyPin(pin: string): boolean {
  const expected = configuredPin();
  return Boolean(expected && sessionSecret() && safeEqual(pin, expected));
}

export function createAdminSession(): string {
  const expiresAt = String(Date.now() + ADMIN_SESSION_SECONDS * 1000);
  return `${expiresAt}.${sign(expiresAt)}`;
}

export function verifyAdminSession(token: string | undefined): boolean {
  if (!token || !sessionSecret()) return false;
  const separator = token.indexOf(".");
  if (separator < 1) return false;

  const expiresAt = token.slice(0, separator);
  const signature = token.slice(separator + 1);
  if (!/^\d+$/.test(expiresAt) || Number(expiresAt) <= Date.now()) return false;
  return safeEqual(signature, sign(expiresAt));
}
