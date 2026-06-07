"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";

const SLIDES = [
  {
    title: "Welcome to Relate",
    description: "Your Memory OS for people, projects, conversations and ideas.",
    icon: (
      <svg viewBox="0 0 48 48" fill="none" className="w-16 h-16">
        <circle cx="24" cy="24" r="20" stroke="url(#g1)" strokeWidth="2" />
        <circle cx="24" cy="24" r="8" fill="url(#g1)" opacity="0.6" />
        <circle cx="24" cy="12" r="3" fill="#d0bcff" />
        <circle cx="34" cy="30" r="3" fill="#4cd7f6" />
        <circle cx="14" cy="30" r="3" fill="#c4b5fd" />
        <line x1="24" y1="12" x2="34" y2="30" stroke="#d0bcff" strokeWidth="1" opacity="0.4" />
        <line x1="24" y1="12" x2="14" y2="30" stroke="#c4b5fd" strokeWidth="1" opacity="0.4" />
        <line x1="14" y1="30" x2="34" y2="30" stroke="#4cd7f6" strokeWidth="1" opacity="0.4" />
        <defs>
          <linearGradient id="g1" x1="4" y1="4" x2="44" y2="44">
            <stop stopColor="#7C3AED" />
            <stop offset="1" stopColor="#6366F1" />
          </linearGradient>
        </defs>
      </svg>
    ),
  },
  {
    title: "Capture Anything",
    description: "Speak naturally. Relate extracts memories, entities and relationships automatically.",
    icon: (
      <svg viewBox="0 0 48 48" fill="none" className="w-16 h-16">
        <rect x="16" y="6" width="16" height="24" rx="8" stroke="#d0bcff" strokeWidth="2" />
        <path d="M12 26c0 6.627 5.373 12 12 12s12-5.373 12-12" stroke="#4cd7f6" strokeWidth="2" strokeLinecap="round" />
        <line x1="24" y1="38" x2="24" y2="44" stroke="#c4b5fd" strokeWidth="2" strokeLinecap="round" />
        <line x1="18" y1="44" x2="30" y2="44" stroke="#c4b5fd" strokeWidth="2" strokeLinecap="round" />
        <path d="M36 18c2 2 2 6 0 8" stroke="#7C3AED" strokeWidth="1.5" strokeLinecap="round" opacity="0.6" />
        <path d="M40 14c4 5 4 13 0 18" stroke="#7C3AED" strokeWidth="1.5" strokeLinecap="round" opacity="0.3" />
      </svg>
    ),
  },
  {
    title: "Never Forget Follow-Ups",
    description: "Relate remembers commitments and turns them into actionable tasks.",
    icon: (
      <svg viewBox="0 0 48 48" fill="none" className="w-16 h-16">
        <rect x="8" y="10" width="32" height="28" rx="4" stroke="#d0bcff" strokeWidth="2" />
        <line x1="8" y1="18" x2="40" y2="18" stroke="#d0bcff" strokeWidth="2" opacity="0.3" />
        <path d="M14 25l3 3 5-5" stroke="#4cd7f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="26" y1="26" x2="34" y2="26" stroke="#c4b5fd" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
        <path d="M14 33l3 3 5-5" stroke="#7C3AED" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity="0.6" />
        <line x1="26" y1="34" x2="34" y2="34" stroke="#c4b5fd" strokeWidth="2" strokeLinecap="round" opacity="0.3" />
      </svg>
    ),
  },
  {
    title: "Connect Everything",
    description: "Every memory becomes part of a living knowledge graph.",
    icon: (
      <svg viewBox="0 0 48 48" fill="none" className="w-16 h-16">
        <circle cx="24" cy="10" r="4" fill="#7C3AED" opacity="0.8" />
        <circle cx="10" cy="28" r="4" fill="#4cd7f6" opacity="0.8" />
        <circle cx="38" cy="28" r="4" fill="#d0bcff" opacity="0.8" />
        <circle cx="16" cy="42" r="3" fill="#c4b5fd" opacity="0.6" />
        <circle cx="32" cy="42" r="3" fill="#4cd7f6" opacity="0.6" />
        <line x1="24" y1="14" x2="10" y2="24" stroke="#d0bcff" strokeWidth="1.5" opacity="0.4" />
        <line x1="24" y1="14" x2="38" y2="24" stroke="#4cd7f6" strokeWidth="1.5" opacity="0.4" />
        <line x1="10" y1="32" x2="38" y2="32" stroke="#7C3AED" strokeWidth="1.5" opacity="0.3" />
        <line x1="10" y1="32" x2="16" y2="39" stroke="#c4b5fd" strokeWidth="1" opacity="0.3" />
        <line x1="38" y1="32" x2="32" y2="39" stroke="#c4b5fd" strokeWidth="1" opacity="0.3" />
        <line x1="16" y1="42" x2="32" y2="42" stroke="#4cd7f6" strokeWidth="1" opacity="0.2" />
      </svg>
    ),
  },
  {
    title: "Ready to Start?",
    description: "Let's build your second brain.",
    icon: (
      <svg viewBox="0 0 48 48" fill="none" className="w-16 h-16">
        <circle cx="24" cy="24" r="18" stroke="url(#g2)" strokeWidth="2" />
        <path d="M20 16l12 8-12 8V16z" fill="url(#g2)" opacity="0.8" />
        <defs>
          <linearGradient id="g2" x1="6" y1="6" x2="42" y2="42">
            <stop stopColor="#7C3AED" />
            <stop offset="1" stopColor="#4cd7f6" />
          </linearGradient>
        </defs>
      </svg>
    ),
  },
];

const slideVariants = {
  enter: (direction: number) => ({
    x: direction > 0 ? 80 : -80,
    opacity: 0,
    scale: 0.96,
  }),
  center: {
    x: 0,
    opacity: 1,
    scale: 1,
  },
  exit: (direction: number) => ({
    x: direction > 0 ? -80 : 80,
    opacity: 0,
    scale: 0.96,
  }),
};

export default function OnboardingFlow({ onComplete }: { onComplete: () => void }) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [direction, setDirection] = useState(1);
  const isLastSlide = currentSlide === SLIDES.length - 1;

  const goNext = useCallback(() => {
    if (isLastSlide) {
      onComplete();
      return;
    }
    setDirection(1);
    setCurrentSlide((prev) => prev + 1);
  }, [isLastSlide, onComplete]);

  const goBack = useCallback(() => {
    if (currentSlide === 0) return;
    setDirection(-1);
    setCurrentSlide((prev) => prev - 1);
  }, [currentSlide]);

  const slide = SLIDES[currentSlide];

  return (
    <div className="h-screen w-screen bg-[#060e20] text-white flex flex-col items-center justify-center overflow-hidden relative">
      {/* Subtle grid background */}
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: "radial-gradient(circle at 1px 1px, rgba(255,255,255,1) 1px, transparent 0)",
          backgroundSize: "32px 32px",
        }}
      />

      {/* Ambient glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-violet-500/5 blur-[120px] pointer-events-none" />

      {/* Skip button */}
      <button
        onClick={onComplete}
        className="absolute top-8 right-8 z-50 text-sm text-white/40 hover:text-white/80 transition-colors font-['JetBrains_Mono',monospace] tracking-wide uppercase"
      >
        Skip
      </button>

      {/* Slide content */}
      <div className="relative z-10 flex flex-col items-center justify-center flex-1 w-full max-w-lg px-8">
        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={currentSlide}
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.4, ease: [0.25, 0.1, 0.25, 1] }}
            className="flex flex-col items-center text-center gap-8"
          >
            {/* Icon */}
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.15, duration: 0.4 }}
              className="p-6 rounded-3xl bg-white/[0.03] border border-white/[0.06] backdrop-blur-sm"
            >
              {slide.icon}
            </motion.div>

            {/* Title */}
            <h1 className="text-3xl md:text-4xl font-light tracking-tight leading-tight">
              {slide.title}
            </h1>

            {/* Description */}
            <p className="text-base md:text-lg text-zinc-400 leading-relaxed max-w-md">
              {slide.description}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Bottom controls */}
      <div className="relative z-10 w-full max-w-lg px-8 pb-12 flex flex-col items-center gap-8">
        {/* Dots */}
        <div className="flex items-center gap-2">
          {SLIDES.map((_, i) => (
            <button
              key={i}
              onClick={() => {
                setDirection(i > currentSlide ? 1 : -1);
                setCurrentSlide(i);
              }}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i === currentSlide
                  ? "w-8 bg-violet-400"
                  : "w-1.5 bg-white/20 hover:bg-white/40"
              }`}
            />
          ))}
        </div>

        {/* Navigation buttons */}
        <div className="flex items-center gap-3 w-full">
          {currentSlide > 0 && (
            <button
              onClick={goBack}
              className="h-12 px-6 rounded-2xl border border-white/10 text-white/60 text-sm font-medium hover:border-white/20 hover:text-white/80 transition-all"
            >
              Back
            </button>
          )}
          <button
            onClick={goNext}
            className={`h-12 flex-1 rounded-2xl text-sm font-medium transition-all duration-300 ${
              isLastSlide
                ? "bg-gradient-to-r from-violet-500 to-indigo-500 text-white hover:shadow-[0_0_40px_rgba(124,58,237,0.3)] hover:-translate-y-0.5"
                : "bg-white/[0.06] border border-white/10 text-white hover:bg-white/[0.1] hover:border-white/20"
            }`}
          >
            {isLastSlide ? "Let's go →" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}
