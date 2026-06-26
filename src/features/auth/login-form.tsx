"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Input } from "@/components/ui";
import { authApi } from "@/lib/api";

const schema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});
type FormData = z.infer<typeof schema>;

export function LoginForm() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" } // Ajout pour calmer TypeScript
  });

  const invoiceLineSchema = z.object({
    description: z.string().min(1, "La description est obligatoire"), // .min(1) rend le champ obligatoire
    quantity: z.number(),
    unitPrice: z.number(),
  });

  async function onSubmit(data: FormData) {
    setServerError(null);
    try {
      // On extrait explicitement les champs attendus par l'API
      const credentials = {
        email: data.email,
        password: data.password,
      };
  
      // On passe cet objet 'credentials' qui correspond parfaitement au type attendu
      const result = await authApi.login(credentials);
      
      document.cookie = `fb_token=${(result as { token: string }).token}; path=/; max-age=86400; SameSite=Lax`;
      window.location.href = "/dashboard";
    } catch (err) {
      setServerError("Incorrect email or password. Try again.");
    }
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-lg font-semibold text-slate-900">Sign in</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Don't have an account?{" "}
          <Link href="/register" className="text-indigo-600 hover:text-indigo-700 font-medium">
            Create one
          </Link>
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
        <Input
          label="Work email"
          type="email"
          placeholder="you@company.com"
          autoComplete="email"
          error={errors.email?.message}
          {...register("email")}
        />
        <Input
          label="Password"
          type="password"
          placeholder="••••••••"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register("password")}
        />

        <div className="flex items-center justify-end">
          <Link href="/forgot-password" className="text-xs text-slate-400 hover:text-slate-600">
            Forgot password?
          </Link>
        </div>

        {serverError && (
          <div className="rounded-[var(--r-md)] bg-rose-50 border border-rose-200 px-3 py-2.5 text-xs text-rose-700">
            {serverError}
          </div>
        )}

        <Button type="submit" loading={isSubmitting} size="lg" className="w-full mt-1">
          Sign in
        </Button>
      </form>
    </div>
  );
}