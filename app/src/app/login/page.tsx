import { redirect } from "next/navigation";
import { getSession, roleHomePath } from "@/lib/auth";
import { BrandMark } from "@/components/AppShell";
import { LoginForm } from "@/components/LoginForm";

export default async function LoginPage() {
  const session = await getSession();
  if (session) redirect(roleHomePath(session.role));

  return (
    <div className="min-h-screen flex flex-col bg-[#fafafa]">
      <header className="h-16 border-b border-[rgba(23,23,23,0.08)] bg-white">
        <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandMark />
            <span className="text-[16px] font-medium text-[#171717]">GYM / LKO</span>
          </div>
          <span className="text-[13px] text-[#737373]">Lucknow gym desk</span>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <LoginForm />
      </main>
    </div>
  );
}
