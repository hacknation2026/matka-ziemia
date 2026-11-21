type Props = {
  title: string;
  subtitle: string;
};

export default function AuthHeader({ title, subtitle }: Props) {
  return (
    <div className="mb-4 lg:mb-7">
      <h1 className="text-[21px] font-bold tracking-tight text-soil lg:text-[32px]">
        {title}
      </h1>
      {/* na telefonie bez podtytułu, jak w aplikacji mobilnej */}
      <p className="mt-1.5 hidden text-base text-muted lg:block">{subtitle}</p>
    </div>
  );
}
