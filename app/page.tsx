"use client";

import { useRouter } from "next/navigation";
import ImmersiveLanding from "@/app/components/ImmersiveLanding";

export default function Home() {
  const router = useRouter();

  return (
    <div className="h-screen overflow-hidden bg-[#0a0a0a] text-zinc-100">
      <ImmersiveLanding onNavigate={() => router.push("/onboarding")} />
    </div>
  );
}
