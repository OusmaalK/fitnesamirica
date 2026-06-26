"use client";

import { useState } from "react";
import Link from "next/link";
import PocketBase from 'pocketbase';

const pb = new PocketBase('http://127.0.0.1:8090');

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await pb.collection('users').authWithPassword(email, password);
      console.log("✅ Succès, redirection en cours...");
      
      // TECHNIQUE ULTIME : Forcer le navigateur à quitter la page immédiatement
      setTimeout(() => {
        window.location.replace('/dashboard');
      }, 100);

    } catch (err: any) {
      console.error("Erreur :", err);
      setError("Email ou mot de passe incorrect.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="max-w-md mx-auto py-20 p-4">
      <div className="text-center mb-8">
        <h1 className="text-2xl font-bold">Fitnes</h1>
        <p className="text-gray-500 mt-2">Connectez-vous pour accéder à votre espace.</p>
      </div>

      <div className="bg-white border rounded-lg p-6 shadow-sm">
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="bg-red-50 text-red-600 p-3 rounded text-sm border border-red-200">
              {error}
            </div>
          )}

          <div className="space-y-2">
            <label className="text-sm font-medium">Adresse email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full p-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="vous@exemple.com"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Mot de passe</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full p-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="••••••••"
            />
            <div className="text-right">
              <Link href="/forgot-password" className="text-sm text-blue-600 hover:underline">
                Mot de passe oublié ?
              </Link>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 text-white py-2 px-4 rounded hover:bg-blue-700 transition disabled:opacity-50"
          >
            {loading ? "Connexion en cours..." : "Se connecter"}
          </button>

          <div className="text-center text-sm text-gray-500 mt-4">
            Pas encore de compte ?{" "}
            <Link href="/register" className="text-blue-600 hover:underline">
              Créez-en un
            </Link>
          </div>
        </form>
      </div>
    </main>
  );
}