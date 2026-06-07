"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";

export default function AIVoiceInput() {
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [supported, setSupported] = useState(false);
  const recognitionRef = useRef<SpeechRecognition | null>(null);

  useEffect(() => {
    const SR =
      typeof window !== "undefined"
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : undefined;
    setSupported(!!SR);
  }, []);

  const toggleListening = useCallback(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const recognition = new SR();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let result = "";
      for (let i = 0; i < event.results.length; i++) {
        result += event.results[i][0].transcript;
      }
      setTranscript(result);
    };

    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);

    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
    setTranscript("");
  }, [listening]);

  return (
    <div className="flex flex-col items-center gap-10">
      {/* Mic button */}
      <div className="relative">
        {/* Outer pulse rings */}
        <AnimatePresence>
          {listening && (
            <>
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: [1, 1.8], opacity: [0.3, 0] }}
                transition={{ duration: 2, repeat: Infinity, ease: "easeOut" }}
                className="absolute inset-0 rounded-full border-2 border-violet-400/40"
              />
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: [1, 1.5], opacity: [0.2, 0] }}
                transition={{ duration: 2, repeat: Infinity, ease: "easeOut", delay: 0.5 }}
                className="absolute inset-0 rounded-full border border-violet-300/30"
              />
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: [1, 2.2], opacity: [0.15, 0] }}
                transition={{ duration: 2.5, repeat: Infinity, ease: "easeOut", delay: 0.3 }}
                className="absolute inset-0 rounded-full bg-violet-500/10"
              />
            </>
          )}
        </AnimatePresence>

        <motion.button
          onClick={toggleListening}
          disabled={!supported}
          whileTap={{ scale: 0.92 }}
          className={`relative z-10 w-28 h-28 rounded-full flex items-center justify-center transition-all duration-500 cursor-pointer ${
            listening
              ? "bg-gradient-to-br from-violet-500 to-indigo-600 shadow-[0_0_60px_rgba(124,58,237,0.4)]"
              : "bg-white/[0.06] border border-white/10 hover:bg-white/[0.1] hover:border-violet-500/30 hover:shadow-[0_0_30px_rgba(124,58,237,0.15)]"
          } ${!supported ? "opacity-30 cursor-not-allowed" : ""}`}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="currentColor"
            className={`w-10 h-10 transition-colors duration-300 ${
              listening ? "text-white" : "text-white/60"
            }`}
          >
            <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5-3c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
          </svg>
        </motion.button>
      </div>

      {/* Status */}
      <div className="text-center space-y-2">
        <p className="text-sm font-['JetBrains_Mono',monospace] tracking-wide uppercase">
          {listening ? (
            <span className="text-violet-400 flex items-center gap-2 justify-center">
              <span className="w-2 h-2 rounded-full bg-violet-400 animate-pulse" />
              Listening…
            </span>
          ) : (
            <span className="text-white/30">Tap to speak</span>
          )}
        </p>
      </div>

      {/* Transcript */}
      <AnimatePresence>
        {transcript && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="max-w-md w-full px-6 py-4 rounded-2xl bg-white/[0.04] border border-white/[0.06] backdrop-blur-sm"
          >
            <p className="text-sm text-zinc-300 leading-relaxed">{transcript}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
