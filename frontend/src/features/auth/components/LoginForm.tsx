import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";

import { Button } from "@/shared/components/Button";
import { FieldLabel } from "@/shared/components/FieldLabel";
import { TextField } from "@/shared/components/TextField";

import { loginWithPassword } from "../api/login";
import { authKeys } from "../queries";
import { loginSchema, type LoginValues } from "../schemas";

export function LoginForm() {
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
        <TextField
          id="password"
          type="password"
          autoComplete="current-password"
          {...form.register("password")}
        />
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
