"use client";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Input } from "@/components/ui";
import Link from "next/link";
import { authApi } from "@/lib/api";


const registerSchema = z.object({
  name: z.string().min(2, "Le nom est requis"),
  email: z.string().email("Email invalide"),
  password: z.string().min(6, "Au moins 6 caractères"),
});

export function RegisterForm() {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (data: any) => {
    try {
      // 1. Appel de l'API (ajoutez organizationName si votre API le demande)
      const result = await authApi.register({
        ...data,
        organizationName: "Fitnes" // Ajoutez un nom par défaut ou un champ dans le formulaire
      });
  
      console.log("Inscription réussie :", result);
  
      // 2. Stockage du token et redirection
      document.cookie = `fb_token=${result.token}; path=/; max-age=86400; SameSite=Lax`;
      window.location.href = "/dashboard";
      
    } catch (error) {
      console.error("Erreur lors de l'inscription :", error);
      // Ajoutez ici un setServerError("Erreur lors de l'inscription") pour l'afficher à l'utilisateur
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
      <Input label="Nom complet" {...register("name")} error={errors.name?.message as string} />
      <Input label="Work email" {...register("email")} error={errors.email?.message as string} />
      <Input label="Password" type="password" {...register("password")} error={errors.password?.message as string} />
      
      <Button type="submit" loading={isSubmitting} className="w-full">
        Créer mon compte
      </Button>

      <p className="text-center text-sm text-slate-500 mt-2">
        Déjà un compte ?{" "}
        <Link href="/" className="text-indigo-600 hover:underline">Se connecter</Link>
      </p>
    </form>
  );
}