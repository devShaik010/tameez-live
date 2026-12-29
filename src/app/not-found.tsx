import Link from "next/link";
export default function NotFound() {
  return (
    <main className="not-found">
      <p>TAMEEZ LIVE</p>
      <h1>OUT OF BOUNDS.</h1>
      <p>This page is not in the ring.</p>
      <Link className="button button-dark" href="/">
        Back to the store
      </Link>
    </main>
  );
}
