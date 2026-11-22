type Props = React.InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  label: string;
};

export default function Field({ id, label, ...input }: Props) {
  return (
    <div className="flex flex-col gap-2 max-lg:gap-0">
      {/* na telefonie etykieta tylko dla czytników ekranu, jak w aplikacji mobilnej */}
      <label
        htmlFor={id}
        className="text-sm font-semibold text-soil max-lg:sr-only"
      >
        {label}
      </label>
      <input id={id} name={id} required className="input" {...input} />
    </div>
  );
}
