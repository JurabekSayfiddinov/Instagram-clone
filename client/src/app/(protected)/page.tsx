import LogoutButton from "../../components/LogoutButton";

export const instant = false;

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#11131b] p-8 text-white">
      <h1 className="mb-8 text-3xl font-bold">
        Welcome to Moments
      </h1>

      <LogoutButton />
    </main>
  );
}