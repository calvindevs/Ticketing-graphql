export function readCookie(name: string): string | null {
  const prefix = `${name}=`;
  const entry = document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith(prefix));

  if (!entry) {
    return null;
  }
  return decodeURIComponent(entry.slice(prefix.length));
}

export async function ensureCsrfCookie(): Promise<void> {
  const response = await fetch("/backend/sanctum/csrf-cookie", {
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch CSRF cookie: ${response.status}`);
  }
}
