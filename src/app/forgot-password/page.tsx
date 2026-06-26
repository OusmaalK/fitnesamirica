"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
// IMPORTANT : On retire authApi et on ajoute PocketBase
import PocketBase from 'pocketbase'; 

// Initialisation de PocketBase (connexion au port 8090)
const pb = new PocketBase('http://127.0.0.1:8090');

// 1. Définition du schéma de validation
const schema = z.object({
  email: z.string().email("Veuillez entrer une adresse email valide"),
});

type FormData = z.infer<typeof schema>;

export default function ForgotPasswordPage() {
  const [isSent, setIsSent] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    try {
      // Appel direct à PocketBase pour demander la réinitialisation du mot de passe
      await pb.collection('users').requestPasswordReset(data.email);
      
      console.log("Email de réinitialisation envoyé avec succès.");
      setIsSent(true);
    } catch (e) {
      console.error("Erreur lors de l'envoi:", e);
      // On affiche quand même "envoyé" pour des raisons de sécurité 
      // (ne pas dire à un pirate si l'email existe ou non dans la base)
      setIsSent(true);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold">Mot de passe oublié ?</h1>
          <p className="text-sm text-slate-500 mt-2">
            Entrez votre adresse email et nous vous enverrons un lien pour réinitialiser votre mot de passe.
          </p>
        </div>

        {!isSent ? (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">Adresse email</label>
              <input
                type="email"
                placeholder="you@company.com"
                className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm ring-offset-white file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                {...register("email")}
              />
              {errors.email && <p className="text-sm text-red-500">{errors.email.message}</p>}
            </div>

            <button 
              type="submit" 
              disabled={isSubmitting}
              className="inline-flex w-full items-center justify-center rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-950 focus:ring-offset-2 disabled:pointer-events-none disabled:opacity-50"
            >
              {isSubmitting ? 'Envoi en cours...' : 'Envoyer les instructions'}
            </button>
          </form>
        ) : (
          <div className="rounded-lg bg-emerald-50 p-4 text-center text-sm text-emerald-800">
            Un email vous a été envoyé. Vérifiez votre boîte de réception.
          </div>
        )}
      </div>
    </main>
  );
}