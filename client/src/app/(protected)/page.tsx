import LogoutButton from "../../components/LogoutButton";
import Link from "next/link";

export const instant = false;

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#11131b] p-8 text-white">
      <h1 className="mb-8 text-3xl font-bold">
        Welcome to Moments
      </h1>

      <div className="flex items-center gap-4">
        <Link href="/search" className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold hover:bg-violet-500">
          Search
        </Link>
        <LogoutButton />
      </div>
    </main>
  );
}
