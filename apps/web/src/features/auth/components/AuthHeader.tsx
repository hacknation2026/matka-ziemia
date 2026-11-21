type Props = {
  title: string;
  subtitle: string;
};

export default function AuthHeader({ title, subtitle }: Props) {
  return (
    <div className="mb-6">
      <h1 className="text-[28px] font-semibold tracking-tight text-soil">
        {title}
      </h1>
      <p className="mt-1.5 text-[15px] text-muted">{subtitle}</p>
    </div>
  );
}
