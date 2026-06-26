"use client";

import PocketBase from 'pocketbase';
import { useState, useEffect } from 'react';

// Connexion à votre base de données locale
const pb = new PocketBase('http://127.0.0.1:8090');

export default function ExercicesPage() {
  const [exercices, setExercices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Créer un contrôleur pour empêcher l'annulation intempestive de la requête
    const abortController = new AbortController();

    async function fetchExercices() {
      try {
        setLoading(true);
        
        // On passe le signal du contrôleur dans les options de la requête
        const resultList = await pb.collection('exercices').getList(1, 50, {
          signal: abortController.signal 
        });

        setExercices(resultList.items);
        setError(null);
      } catch (err) {
        // Si l'erreur est une annulation, on ne l'affiche pas
        if (err.name === 'AbortError' || err.message?.includes('aborted')) {
          console.log("Requête annulée (normal si vous changez de page).");
          return;
        }
        
        console.error("Erreur technique :", err);
        setError("Impossible de charger les exercices.");
      } finally {
        setLoading(false);
      }
    }

    fetchExercices();

    // Nettoyer le contrôleur si l'utilisateur quitte la page
    return () => {
      abortController.abort();
    };
  }, []);

  if (loading) return <div style={{ padding: '20px' }}>Chargement des exercices...</div>;

  if (error) return <div style={{ padding: '20px', color: 'red' }}>{error}</div>;

  return (
    <div style={{ fontFamily: 'Arial, sans-serif', maxWidth: '800px', margin: '0 auto', padding: '20px' }}>
      <h1>📋 Liste des exercices</h1>
      
      {exercices.length === 0 ? (
        <p>Aucun exercice trouvé.</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0 }}>
          {exercices.map((exercice) => (
            <li key={exercice.id} style={{ 
              backgroundColor: '#f4f4f4', 
              marginBottom: '10px', 
              padding: '15px', 
              borderRadius: '8px',
              borderLeft: '4px solid #4CAF50'
            }}>
              <h3 style={{ margin: '0 0 5px 0' }}>{exercice.title}</h3>
              <p>{exercice.text}</p>
              <div style={{ display: 'flex', gap: '15px', fontSize: '0.9rem', color: '#555' }}>
                <span>⏱️ {exercice.duration} min</span>
                <span>🏋️ {exercice.difficulty}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}