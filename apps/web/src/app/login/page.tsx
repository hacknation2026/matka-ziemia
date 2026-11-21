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
        title="Zaloguj się"
        subtitle="Witaj ponownie w swoim gospodarstwie."
      />
      <LoginForm />
      <OAuthButtons />
      <AuthFooter
        text="Nie masz konta?"
        linkText="Załóż je za darmo"
        href="/register"
      />
    </AuthCard>
  );
}
