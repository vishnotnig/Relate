"use client";

import { useRouter } from "next/navigation";
import AIVoiceInput from "@/app/components/ai-voice-input";

export default function CapturePage() {
  const router = useRouter();

  return (
    <div className="h-screen w-screen bg-[#060e20] text-white flex flex-col items-center justify-center overflow-hidden relative">
      {/* Subtle grid */}
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: "radial-gradient(circle at 1px 1px, rgba(255,255,255,1) 1px, transparent 0)",
          backgroundSize: "32px 32px",
        }}
      />

      {/* Ambient glow */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full bg-violet-500/[0.04] blur-[100px] pointer-events-none" />

      {/* Content */}
      <div className="relative z-10 flex flex-col items-center justify-center flex-1 gap-12 px-8">
        {/* Headline */}
        <div className="text-center space-y-3">
          <h1 className="text-4xl md:text-5xl font-light tracking-tight">
            <span className="opacity-80">Think out loud.</span>
          </h1>
          <p className="text-lg text-zinc-400">We'll remember.</p>
        </div>

        {/* Voice input */}
        <AIVoiceInput />
      </div>

      {/* Continue button */}
      <div className="relative z-10 pb-12">
        <button
          onClick={() => router.push("/chat")}
          className="px-10 py-4 rounded-2xl border border-white/10 text-white/60 text-sm font-medium hover:bg-white/[0.06] hover:text-white hover:border-white/20 transition-all duration-300"
        >
          Continue to Relate →
        </button>
      </div>
    </div>
  );
}
