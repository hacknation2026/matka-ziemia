import AuthCard from "@/components/auth/AuthCard";
import AuthFooter from "@/components/auth/AuthFooter";
import AuthHeader from "@/components/auth/AuthHeader";
import OAuthButtons from "@/components/auth/OAuthButtons";
import RegisterForm from "@/components/auth/RegisterForm";

export default function RegisterPage() {
  return (
    <AuthCard>
      <AuthHeader title="Załóż konto" subtitle="Dołącz do Matki Ziemi" />
      <RegisterForm />
      <OAuthButtons />
      <AuthFooter text="Masz już konto?" linkText="Zaloguj się" href="/login" />
    </AuthCard>
  );
}
