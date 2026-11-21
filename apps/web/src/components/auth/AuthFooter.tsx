import Link from "next/link";

type Props = {
  text: string;
  linkText: string;
  href: string;
};

export default function AuthFooter({ text, linkText, href }: Props) {
  return (
    <div className="mt-8 text-center">
      <p className="text-sm text-gray-500">
        {text}{" "}
        <Link
          href={href}
          className="font-medium text-black underline-offset-4 transition hover:underline"
        >
          {linkText}
        </Link>
      </p>
    </div>
  );
}
