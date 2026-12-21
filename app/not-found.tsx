export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-canvas px-6 text-center text-chalk">
      <div>
        <p className="text-5xl" aria-hidden>
          🛰️
        </p>
        <h1 className="mt-3 text-2xl font-semibold">Page not found</h1>
        <p className="mt-1 text-sm text-mist">This page drifted off into space.</p>
        <a
          href="/"
          className="mt-5 inline-block rounded-full bg-chalk px-5 py-2.5 text-sm font-semibold text-canvas"
        >
          Back to notes
        </a>
      </div>
    </main>
  );
}
