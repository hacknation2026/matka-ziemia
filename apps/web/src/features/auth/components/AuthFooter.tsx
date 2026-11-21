import Link from "next/link";

type Props = {
  text: string;
  linkText: string;
  href: string;
};

// Telefon: pasek przyklejony do dołu ekranu; desktop: zwykła linijka pod formularzem.
export default function AuthFooter({ text, linkText, href }: Props) {
  return (
    <div className="-mx-6 mt-auto border-t border-line px-4 pt-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] text-center lg:mx-0 lg:mt-8 lg:border-0 lg:p-0">
      <p className="text-[13.5px] text-muted lg:text-[15px]">
        {text}{" "}
        <Link
          href={href}
          className="font-bold text-leaf underline-offset-4 transition hover:underline"
        >
          {linkText}
        </Link>
      </p>
    </div>
  );
}
