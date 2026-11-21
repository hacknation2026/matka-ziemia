type Props = React.InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  label: string;
};

export default function Field({ id, label, ...input }: Props) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium text-gray-700">
        {label}
      </label>
      <input
        id={id}
        name={id}
        required
        className="w-full rounded-2xl border border-gray-300 bg-white px-4 py-3 text-black outline-none transition placeholder:text-gray-400 focus:border-black"
        {...input}
      />
    </div>
  );
}
