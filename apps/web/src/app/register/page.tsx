import {
  AuthCard,
  AuthFooter,
  AuthHeader,
  OAuthButtons,
  RegisterForm,
} from "@/features/auth";

export default function RegisterPage() {
  return (
    <AuthCard>
      <AuthHeader
        title="Załóż konto"
        subtitle="Dołącz do Matki Ziemi i sprawdź swoje pola."
      />
      <RegisterForm />
      <OAuthButtons />
      <AuthFooter text="Masz już konto?" linkText="Zaloguj się" href="/login" />
    </AuthCard>
  );
}
