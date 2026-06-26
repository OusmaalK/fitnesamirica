export default function DiagnosticPage() {
    return (
      <div className="p-20 bg-blue-600 min-h-screen text-white">
        <h1 className="text-5xl font-bold underline">Diagnostic Tailwind</h1>
        <p className="mt-4 text-xl">
          Si ce texte est bleu avec un fond bleu, Tailwind est bien installé.
          Si le fond est blanc et le texte noir, Tailwind est **inactif**.
        </p>
      </div>
    );
  }