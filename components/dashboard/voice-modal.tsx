"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AudioLines, Loader2, Mic, Square, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { suggestCategory, suggestTitle } from "@/lib/ai";
import { tapHaptic } from "@/lib/native/haptics";
import { startNativeSpeech, type SpeechSession } from "@/lib/native/speech";
import { directAiConfigured, transcribeDirect } from "@/lib/ai-direct";
import { useNotes } from "@/lib/store";
import { Equalizer } from "@/components/ui/equalizer";
import { clockTime } from "@/lib/utils";

interface VoiceModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (noteId: string) => void;
}

/**
 * Voice-to-note capture. Records audio with MediaRecorder and, when the
 * browser exposes SpeechRecognition, keeps a live transcript. Without the AI
 * backend the note stores the duration plus whatever transcript we captured -
 * never an invented one.
 */
export function VoiceModal({ open, onClose, onCreated }: VoiceModalProps) {
  const { createNote, addBlock, categories, updateNote } = useNotes();
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [transcript, setTranscript] = useState("");
  /** Live, not-yet-final native recognition text. */
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const nativeSpeechRef = useRef<SpeechSession | null>(null);
  // #25: real microphone levels for the equalizer while recording.
  const [levels, setLevels] = useState<number[]>([]);
  const analyserRef = useRef<{ ctx: AudioContext; data: Uint8Array<ArrayBuffer> } | null>(null);
  const levelFrameRef = useRef<number | null>(null);

  const stopLevels = () => {
    if (levelFrameRef.current !== null) cancelAnimationFrame(levelFrameRef.current);
    levelFrameRef.current = null;
    void analyserRef.current?.ctx.close().catch(() => {});
    analyserRef.current = null;
    setLevels([]);
  };

  const startLevels = (stream: MediaStream) => {
    try {
      const ctx = new AudioContext();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.75;
      source.connect(analyser);
      const data = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      analyserRef.current = { ctx, data };
      const sample = () => {
        const current = analyserRef.current;
        if (!current) return;
        const target = current.ctx === ctx ? analyser : null;
        if (!target) return;
        target.getByteFrequencyData(current.data);
        const bands = 5;
        const step = Math.floor(current.data.length / bands);
        const next: number[] = [];
        for (let band = 0; band < bands; band += 1) {
          let sum = 0;
          for (let i = band * step; i < (band + 1) * step; i += 1) sum += current.data[i];
          next.push(Math.min(1, sum / step / 180));
        }
        setLevels(next);
        levelFrameRef.current = requestAnimationFrame(sample);
      };
      sample();
    } catch {
      // No audio analysis available: the timer still runs.
    }
  };

  const stopTracks = () => {
    recorderRef.current?.stream.getTracks().forEach((track) => track.stop());
  };

  const stopRecording = () => {
    recorderRef.current?.state === "recording" && recorderRef.current.stop();
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    void nativeSpeechRef.current?.stop();
    nativeSpeechRef.current = null;
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
    setInterim("");
    setRecording(false);
    stopLevels();
  };

  useEffect(() => {
    if (!open) {
      stopRecording();
      setSeconds(0);
      setTranscript("");
      setError(null);
    }
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const startRecording = async () => {
    void tapHaptic();
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunksRef.current.push(event.data);
      };
      recorder.start();
      recorderRef.current = recorder;
      startLevels(stream);
      setRecording(true);
      setSeconds(0);
      timerRef.current = window.setInterval(() => setSeconds((value) => value + 1), 1000);

      // Native bridge first: the Android WebView has no SpeechRecognition.
      const native = await startNativeSpeech({
        onText: (chunk, final) => {
          if (final) {
            setTranscript((prev) => `${prev} ${chunk}`.trim());
            setInterim("");
          } else {
            setInterim(chunk);
          }
        },
        onError: setError,
      });
      if (native) nativeSpeechRef.current = native;

      const SpeechRecognition = native
        ? undefined
        : (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
            .SpeechRecognition ??
          (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
      if (SpeechRecognition) {
        const recognition = new SpeechRecognition() as {
          continuous: boolean;
          interimResults: boolean;
          onresult: (event: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void;
          start: () => void;
          stop: () => void;
        };
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.onresult = (event) => {
          let finalText = "";
          for (let index = event.resultIndex; index < event.results.length; index += 1) {
            const result = event.results[index];
            if (result.isFinal) finalText += result[0].transcript;
          }
          if (finalText) setTranscript((prev) => `${prev} ${finalText}`.trim());
        };
        recognition.start();
        recognitionRef.current = recognition;
      }
    } catch {
      setError("Microphone unavailable. Check the browser permission, or type the note instead.");
    }
  };

  const [finishing, setFinishing] = useState(false);

  const finish = async (asText?: string) => {
    void tapHaptic();
    stopRecording();
    let text = (asText ?? `${transcript} ${interim}`).trim();
    // No live transcript? Send the recording to Gemini for real transcription.
    if (!text && directAiConfigured() && chunksRef.current.length > 0) {
      setFinishing(true);
      try {
        // Give MediaRecorder a moment to flush its final chunk.
        await new Promise((resolve) => window.setTimeout(resolve, 180));
        const blob = new Blob(chunksRef.current, {
          type: recorderRef.current?.mimeType || "audio/webm",
        });
        text = (await transcribeDirect(blob)).trim();
        setTranscript(text);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Could not transcribe the recording");
      } finally {
        setFinishing(false);
      }
    }
    const note = createNote({
      title: text ? `Voice memo · ${text.slice(0, 32)}` : `Voice memo · ${clockTime(seconds)}`,
      noteType: "voice",
      colorTheme: "#9EC5E5",
      emojiBadge: "🎙️",
    });
    addBlock(note.id, {
      id: `block-${Date.now()}`,
      kind: "paragraph",
      text: text
        ? `${clockTime(seconds)} · Transcribed: ${text}`
        : `${clockTime(seconds)} · Voice recording captured on this device. Transcription needs the AI backend.`,
    });
    stopTracks();
    onClose();
    onCreated(note.id);

    // AI polish (#8): title and file the voice note when the backend is
    // configured. The raw transcript is already saved, so a failure here just
    // leaves the note as captured.
    if (text) {
      void (async () => {
        try {
          const title = await suggestTitle(text);
          const clean = title.text.trim().slice(0, 80);
          if (clean) updateNote(note.id, { title: clean });
          if (categories.length > 0) {
            const picked = await suggestCategory(
              text,
              categories.map((category) => category.name),
            );
            const match = categories.find(
              (category) =>
                category.name.toLowerCase() === (picked.category ?? "").trim().toLowerCase(),
            );
            if (match) updateNote(note.id, { category_id: match.id });
          }
        } catch {
          // AI is optional for voice notes; the transcript is already stored.
        }
      })();
    }
  };

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center px-5"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <button
            type="button"
            aria-label="Close voice capture"
            onClick={() => {
              stopRecording();
              onClose();
            }}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Voice to note"
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            className="relative w-full max-w-sm rounded-sheet border border-hairline bg-[#151517] p-5 shadow-sheet"
          >
            <div className="mb-4 flex items-center justify-between">
              <p className="text-[15px] font-semibold text-white">Voice to note</p>
              <button
                type="button"
                onClick={() => {
                  stopRecording();
                  onClose();
                }}
                aria-label="Close"
                className="grid size-8 place-items-center rounded-full bg-white/10 text-white"
              >
                <X size={15} />
              </button>
            </div>

            <div className="flex flex-col items-center gap-3 py-4">
              <button
                type="button"
                onClick={recording ? () => void finish() : startRecording}
                aria-label={recording ? "Stop recording" : "Start recording"}
                className="relative grid size-24 place-items-center rounded-full bg-card-sky text-ink transition active:scale-95"
              >
                {recording ? <Square size={30} fill="currentColor" /> : <Mic size={34} />}
                {recording ? (
                  <span className="rec-dot absolute -right-1 -top-1 size-4 rounded-full bg-[#F87171]" />
                ) : null}
              </button>
              <p className="font-mono text-2xl tabular-nums text-white">{clockTime(seconds)}</p>
              {recording ? (
                <Equalizer levels={levels.length ? levels : undefined} className="h-7 w-24 text-card-sky" />
              ) : null}
              <p className="flex items-center gap-1.5 text-xs text-muted">
                <AudioLines size={13} />
                {recording ? "Listening… tap to stop" : "Tap the mic to record"}
              </p>
            </div>

            <label className="block">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                Transcript
              </span>
              <textarea
                value={[transcript, interim].filter(Boolean).join(" ")}
                onChange={(event) => {
                  setInterim("");
                  setTranscript(event.target.value);
                }}
                rows={3}
                placeholder="Live transcript appears here - or type it yourself."
                className="w-full resize-none rounded-2xl border border-hairline bg-[#0f0f11] p-3 text-sm text-white placeholder:text-muted/70 outline-none focus:border-white/40"
              />
            </label>

            {error ? <p className="mt-2 text-xs text-[#FCA5A5]">{error}</p> : null}

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => void finish()}
                disabled={finishing}
                className="flex flex-1 items-center justify-center gap-2 rounded-full bg-white px-4 py-3 text-sm font-semibold text-black transition active:scale-[0.98] disabled:opacity-60"
              >
                {finishing ? <Loader2 size={14} className="animate-spin" /> : null}
                {finishing ? "Transcribing…" : "Save as note"}
              </button>
              <button
                type="button"
                onClick={() => {
                  stopRecording();
                  onClose();
                }}
                className="rounded-full border border-hairline px-4 py-3 text-sm font-medium text-muted transition hover:text-white"
              >
                Cancel
              </button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
