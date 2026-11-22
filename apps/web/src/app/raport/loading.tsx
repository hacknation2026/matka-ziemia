export default function ReportLoading() {
  return (
    <main className="grid h-full place-items-center p-6 text-center">
      <p role="status" className="text-[15px] text-muted">
        Pobieram dane i liczę raport… To może potrwać do 30 sekund.
      </p>
    </main>
  );
}
