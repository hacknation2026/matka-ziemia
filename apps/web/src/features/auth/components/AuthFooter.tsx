import Link from "next/link";

type Props = {
  text: string;
  linkText: string;
  href: string;
};

export default function AuthFooter({ text, linkText, href }: Props) {
  return (
    <div className="mt-6 text-center">
      <p className="text-sm text-muted">
        {text}{" "}
        <Link
          href={href}
          className="font-semibold text-leaf underline-offset-4 transition hover:underline"
        >
          {linkText}
        </Link>
      </p>
    </div>
  );
}
