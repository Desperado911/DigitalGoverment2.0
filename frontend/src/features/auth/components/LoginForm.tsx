import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/shared/components/Button";
import { FieldLabel } from "@/shared/components/FieldLabel";
import { TextField } from "@/shared/components/TextField";

import { loginWithPassword } from "../api/login";
import { authKeys } from "../queries";
import { loginSchema, type LoginValues } from "../schemas";

export function LoginForm() {
  const [showPassword, setShowPassword] = useState(false);
  const router = useRouter();
  const queryClient = useQueryClient();
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: "", password: "" },
    mode: "onSubmit",
  });

  const mutation = useMutation({
    mutationFn: loginWithPassword,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: authKeys.all });
      router.replace("/");
    },
  });

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
      noValidate
    >
      <div>
        <FieldLabel htmlFor="username">Имя пользователя</FieldLabel>
        <TextField
          id="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          autoFocus
          {...form.register("username")}
        />
        {form.formState.errors.username ? (
          <p className="mt-1 text-sm text-risk" role="alert">
            {form.formState.errors.username.message}
          </p>
        ) : null}
      </div>

      <div>
        <FieldLabel htmlFor="password">Пароль</FieldLabel>
        <div className="relative">
          <TextField
          className="pr-12"
          id="password"
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          {...form.register("password")}
        />
          <button type="button" aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}
            onClick={() => setShowPassword(!showPassword)}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground">
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
              <circle cx="12" cy="12" r="3" />
              {showPassword && <path d="M3 3l18 18" />}
            </svg>
          </button>
        </div>
        {form.formState.errors.password ? (
          <p className="mt-1 text-sm text-risk" role="alert">
            {form.formState.errors.password.message}
          </p>
        ) : null}
      </div>

      {mutation.error ? (
        <p className="text-sm text-risk" role="alert">
          {mutation.error.message}
        </p>
      ) : null}

      <Button type="submit" disabled={mutation.isPending}>
        {mutation.isPending ? "Вход…" : "Войти"}
      </Button>
    </form>
  );
}
