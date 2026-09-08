import { apiRequest } from "@/shared/api/client";
import { ApiError } from "@/shared/api/errors";
import { setTokens } from "@/shared/api/token-store";

import { tokenPairSchema, type LoginValues } from "../schemas";

export async function loginWithPassword(values: LoginValues): Promise<void> {
  try {
    const payload = await apiRequest("/token/", {
      method: "POST",
      body: values,
      skipAuth: true,
    });
    const tokens = tokenPairSchema.parse(payload);
    setTokens(tokens);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      throw new Error("Неверный логин или пароль.");
    }
    throw error;
  }
}
