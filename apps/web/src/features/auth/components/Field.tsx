type Props = React.InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  label: string;
};

export default function Field({ id, label, ...input }: Props) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-semibold text-soil">
        {label}
      </label>
      <input id={id} name={id} required className="input" {...input} />
    </div>
  );
}
