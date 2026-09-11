export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, body: unknown, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

export function messageFromApiBody(body: unknown, fallback: string): string {
  if (typeof body !== "object" || body === null) {
    return fallback;
  }

  if ("detail" in body && typeof body.detail === "string") {
    return body.detail;
  }

  const parts: string[] = [];
  for (const value of Object.values(body)) {
    if (typeof value === "string") {
      parts.push(value);
    } else if (Array.isArray(value)) {
      for (const item of value) {
        if (typeof item === "string") {
          parts.push(item);
        }
      }
    }
  }

  return parts.length > 0 ? parts.join(" ") : fallback;
}
