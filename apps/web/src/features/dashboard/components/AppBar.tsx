import AccountMenu, { type AccountProps } from "./AccountMenu";
import AppMark from "./AppMark";

type Props = AccountProps & {
  title: string;
  subtitle: string;
};

// Górny pasek na telefonie (jak w aplikacji mobilnej): znak, tytuł ekranu i awatar z menu konta.
// Od md jego rolę przejmuje menu boczne i nagłówek panelu.
export default function AppBar({ title, subtitle, ...account }: Props) {
  return (
    <header className="relative z-[1150] flex shrink-0 items-center gap-3 border-b border-line bg-white px-[18px] pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 md:hidden">
      <AppMark />
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-lg leading-tight font-bold tracking-tight">
          {title}
        </h1>
        <p className="truncate text-[12.5px] text-muted">{subtitle}</p>
      </div>
      <div data-guide="konto">
        <AccountMenu placement="below" {...account} />
      </div>
    </header>
  );
}
