import AuthCard from "@/components/auth/AuthCard";
import AuthFooter from "@/components/auth/AuthFooter";
import AuthHeader from "@/components/auth/AuthHeader";
import LoginForm from "@/components/auth/LoginForm";
import OAuthButtons from "@/components/auth/OAuthButtons";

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
