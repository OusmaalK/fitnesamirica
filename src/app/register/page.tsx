import { Card, CardContent, PageHeader } from "@/components/ui";
import { RegisterForm } from "@/features/auth/register-form";

export default function RegisterPage() {
  return (
    <main className="max-w-md mx-auto py-20">
      <PageHeader 
        title="Créer un compte" 
        description="Rejoignez FitnesAmirica dès aujourd'hui." 
      />
      <Card>
        <CardContent>
          <RegisterForm />
        </CardContent>
      </Card>
    </main>
  );
}