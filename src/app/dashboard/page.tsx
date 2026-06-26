"use client";

import PocketBase from 'pocketbase';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

const pb = new PocketBase('http://127.0.0.1:8090');

export default function DashboardPage() {
  const [userName, setUserName] = useState("Athlète");
  const [exercices, setExercices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // États pour les statistiques
  const [stats, setStats] = useState({
    totalExercises: 0,
    completedToday: 0,
    streak: 5,
  });

  // NOUVEAU : État pour l'historique des activités
  const [recentActivities, setRecentActivities] = useState<any[]>([]);

  // États modale
  const [showModal, setShowModal] = useState(false);
  const [currentExercice, setCurrentExercice] = useState<any>(null);
  const [sets, setSets] = useState(3);
  const [reps, setReps] = useState(10);
  const [savingWorkout, setSavingWorkout] = useState(false);

  const router = useRouter();

  useEffect(() => {
    let isMounted = true;

    async function loadDashboard() {
      try {
        if (!pb.authStore.isValid) {
          router.push('/');
          return;
        }

        if (pb.authStore.model && isMounted) {
          const fullName = pb.authStore.model.name || pb.authStore.model.email?.split('@')[0] || "Athlète";
          setUserName(fullName);
        }

        // 1. Récupérer les exercices
        const exos = await pb.collection('exercices').getList(1, 50);
        if (isMounted) setExercices(exos.items);

        // 2. Récupérer les sessions de l'utilisateur
        const sessions = await pb.collection('workout_sessions').getList(1, 50, {
          filter: `user = '${pb.authStore.model?.id}'`,
          sort: '-created', // Trier par date de création (le plus récent en premier)
          expand: 'exercice', // Charger les détails de l'exercice lié
        });

        // 3. Compter les séances d'aujourd'hui
        const today = new Date().toISOString().split('T')[0];
        let countToday = 0;
        sessions.items.forEach((item: any) => {
          if (item.date && item.date.startsWith(today)) {
            countToday++;
          }
        });

        if (isMounted) {
          setStats({
            totalExercises: exos.totalItems,
            completedToday: countToday,
            streak: 5,
          });
          // On remplit la liste des activités récentes
          setRecentActivities(sessions.items);
          setLoading(false);
        }
      } catch (error: any) {
        if (error.name === 'AbortError' || error.message?.includes('aborted')) {
          return;
        }
        console.error("Erreur Dashboard:", error);
        if (isMounted) setLoading(false);
      }
    }

    loadDashboard();

    return () => {
      isMounted = false;
    };
  }, [router]);

  // --- ENREGISTRER LA SÉANCE ---
  const handleStartWorkout = async () => {
    if (!currentExercice) return;
    
    setSavingWorkout(true);
    try {
      const data = {
        user: pb.authStore.model?.id,
        exercice: currentExercice.id,
        sets: Number(sets),
        reps: Number(reps),
        date: new Date().toISOString(),
      };

      const response = await fetch('http://127.0.0.1:8090/api/collections/workout_sessions/records', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${pb.authStore.token}`
        },
        body: JSON.stringify(data)
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(`Erreur ${response.status}: ${errorData.message || 'Inconnue'}`);
      }
      
      setShowModal(false);
      setCurrentExercice(null);
      setSets(3);
      setReps(10);
      window.location.reload(); 
    } catch (error: any) {
      console.error("❌ Erreur :", error);
      alert(`Erreur : ${error.message || "Impossible d'enregistrer la séance."}`);
    } finally {
      setSavingWorkout(false);
    }
  };

  const handleLogout = () => {
    pb.authStore.clear();
    router.push('/');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-slate-500">Chargement...</p>
        </div>
      </div>
    );
  }

  const recommendedExo = exercices.length > 0 ? exercices[0] : null;

  // Fonction pour formater la date (ex: "Il y a 2 heures")
  const formatTimeAgo = (dateStr: string) => {
    const now = new Date();
    const past = new Date(dateStr);
    const diffMs = now.getTime() - past.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return "À l'instant";
    if (diffMins < 60) return `Il y a ${diffMins} min`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `Il y a ${diffHours} h`;
    return `Il y a ${Math.floor(diffHours / 24)} j`;
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="bg-white shadow-sm border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-2xl">💪</span>
            <h1 className="text-xl font-bold text-slate-800">FitnesAmirica</h1>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/exercices" className="text-sm text-blue-600 font-medium hover:underline">Voir tous les exercices</Link>
            <button onClick={handleLogout} className="px-4 py-2 text-sm font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition">Déconnexion</button>
          </div>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl p-8 text-white mb-8 shadow-lg">
          <div className="flex justify-between items-start">
            <div>
              <h2 className="text-3xl font-bold mb-2">Bonjour, <span className="text-yellow-300">{userName}</span> 👋</h2>
              <p className="text-blue-100 text-lg max-w-md">Voici votre résumé fitness du jour.</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <div className="flex items-center gap-4">
              <div className="bg-blue-100 p-3 rounded-full text-blue-600 text-xl">📋</div>
              <div>
                <p className="text-sm text-slate-500 font-medium">Exercices</p>
                <p className="text-2xl font-bold text-slate-800">{stats.totalExercises}</p>
              </div>
            </div>
          </div>
          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <div className="flex items-center gap-4">
              <div className="bg-green-100 p-3 rounded-full text-green-600 text-xl">✅</div>
              <div>
                <p className="text-sm text-slate-500 font-medium">Aujourd'hui</p>
                <p className="text-2xl font-bold text-slate-800">{stats.completedToday}</p>
              </div>
            </div>
          </div>
          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <div className="flex items-center gap-4">
              <div className="bg-yellow-100 p-3 rounded-full text-yellow-600 text-xl">🔥</div>
              <div>
                <p className="text-sm text-slate-500 font-medium">Série</p>
                <p className="text-2xl font-bold text-slate-800">{stats.streak} jours</p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="col-span-2">
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
              <h3 className="text-lg font-semibold text-slate-800 mb-4">🔥 Exercice recommandé du jour</h3>
              {recommendedExo ? (
                <div className="bg-slate-50 rounded-lg p-5 border border-slate-100">
                  <div className="flex justify-between items-start mb-3">
                    <h4 className="font-bold text-lg text-slate-800">{recommendedExo.title}</h4>
                    <span className="text-xs font-semibold px-2 py-1 bg-indigo-100 text-indigo-700 rounded-full uppercase">{recommendedExo.difficulty}</span>
                  </div>
                  <p className="text-slate-600 mb-4">{recommendedExo.text}</p>
                  <button onClick={() => { setCurrentExercice(recommendedExo); setShowModal(true); }} className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition shadow-sm">Commencer cet exercice</button>
                </div>
              ) : <p className="text-slate-500">Aucun exercice.</p>}
            </div>
          </div>
          
          {/* NOUVEAU TABLEAU DYNAMIQUE */}
          <div className="col-span-1">
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 h-full">
              <h3 className="text-lg font-semibold text-slate-800 mb-4">📅 Activité récente</h3>
              <div className="space-y-4">
                {recentActivities.length === 0 ? (
                  <p className="text-sm text-slate-400 text-center py-4">Aucune activité enregistrée.</p>
                ) : (
                  recentActivities.slice(0, 5).map((activity) => {
                    const exoName = activity.expand?.exercice?.title || "Exercice inconnu";
                    return (
                      <div key={activity.id} className="flex items-center gap-3 border-b border-slate-100 pb-3 last:border-0 last:pb-0">
                        <div className="bg-green-100 text-green-600 rounded-full p-2 text-sm">✔️</div>
                        <div>
                          <p className="text-sm font-medium text-slate-800">{exoName}</p>
                          <p className="text-xs text-slate-500">{formatTimeAgo(activity.created)}</p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      </main>

      {showModal && currentExercice && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 relative">
            <button onClick={() => setShowModal(false)} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 text-xl">✕</button>
            <h2 className="text-xl font-bold text-slate-800 mb-1">{currentExercice.title}</h2>
            <p className="text-sm text-slate-500 mb-4">{currentExercice.text}</p>
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Séries</label>
                <input type="number" min="1" value={sets} onChange={(e) => setSets(Number(e.target.value))} className="w-full p-2 border rounded" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Répétitions</label>
                <input type="number" min="1" value={reps} onChange={(e) => setReps(Number(e.target.value))} className="w-full p-2 border rounded" />
              </div>
            </div>
            <button onClick={handleStartWorkout} disabled={savingWorkout} className="w-full py-3 bg-green-600 hover:bg-green-700 text-white rounded-lg font-bold shadow-sm transition disabled:opacity-50">
              {savingWorkout ? "..." : "✅ Enregistrer"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}