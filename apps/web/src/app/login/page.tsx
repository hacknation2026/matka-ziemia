import {
  AuthCard,
  AuthFooter,
  AuthHeader,
  LoginForm,
  OAuthButtons,
} from "@/features/auth";

export default function LoginPage() {
  return (
    <AuthCard>
      <AuthHeader
        title="Witaj ponownie"
        subtitle="Zaloguj się, aby kontynuować!"
      />
      <LoginForm />
      <OAuthButtons />
      <AuthFooter
        text="Nie masz konta?"
        linkText="Zarejestruj się"
        href="/register"
      />
    </AuthCard>
  );
}
