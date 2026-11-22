type Props = {
  loading: boolean;
  label: string;
  loadingLabel: string;
};

export default function SubmitButton({ loading, label, loadingLabel }: Props) {
  return (
    <button type="submit" disabled={loading} className="btn mt-1.5 w-full">
      {loading ? loadingLabel : label}
    </button>
  );
}
