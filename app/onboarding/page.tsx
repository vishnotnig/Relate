"use client";

import { useRouter } from "next/navigation";
import OnboardingFlow from "@/app/components/onboarding-flow";

export default function OnboardingPage() {
  const router = useRouter();

  return <OnboardingFlow onComplete={() => router.push("/capture")} />;
}
