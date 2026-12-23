"use client";

import { Mic, Plus } from "lucide-react";
import { Equalizer } from "@/components/ui/equalizer";
import { tapHaptic } from "@/lib/native/haptics";

interface ActionDockProps {
  onCreateNote: () => void;
  onVoiceNote: () => void;
  /** True while the voice capture sheet is open (#25). */
  voiceActive?: boolean;
}

export function ActionDock({ onCreateNote, onVoiceNote, voiceActive = false }: ActionDockProps) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center pb-[max(24px,env(safe-area-inset-bottom))]">
      <div className="pointer-events-auto flex items-center gap-3 rounded-full border border-white/[0.07] bg-[#141416]/60 p-2 shadow-dock backdrop-blur-[20px]">
        <button
          type="button"
          onClick={() => {
            void tapHaptic();
            onCreateNote();
          }}
          aria-label="New note"
          className="grid size-14 place-items-center rounded-full border border-white/10 bg-black text-white transition active:scale-95 hover:bg-[#141414]"
        >
          <Plus size={26} strokeWidth={2.4} />
        </button>
        <button
          type="button"
          onClick={() => {
            void tapHaptic();
            onVoiceNote();
          }}
          aria-label={voiceActive ? "Listening" : "Voice to note"}
          aria-pressed={voiceActive}
          className={
            voiceActive
              ? "grid size-14 place-items-center rounded-full bg-card-sky text-ink transition active:scale-95"
              : "grid size-14 place-items-center rounded-full bg-[#2A2A2E]/80 text-white transition active:scale-95 hover:bg-[#34343a]"
          }
        >
          {voiceActive ? <Equalizer className="h-6 w-8 text-ink" /> : <Mic size={22} strokeWidth={2.2} />}
        </button>
      </div>
    </div>
  );
}
