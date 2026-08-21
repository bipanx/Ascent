"use client";

import { useCallback, useRef, useState } from "react";

export interface RecordedAudio {
  dataUrl: string;
  type: string;
  size: number;
  durationSeconds: number;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** First MIME type this browser's MediaRecorder actually supports — Chrome/Firefox favor webm/opus, Safari favors mp4. */
function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined" || !MediaRecorder.isTypeSupported) return undefined;
  return ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find((t) => MediaRecorder.isTypeSupported(t));
}

/**
 * Real mic capture via MediaRecorder — no server round-trip while
 * recording. `stop()` resolves the finished clip as a data: URL, ready to
 * hand to the same attachment pipeline chat file uploads already use
 * (src/components/coach/chat-attachment.tsx, chatAttachmentSchema).
 */
export function useVoiceRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const startedAtRef = useRef(0);
  const cancelledRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const isSupported =
    typeof window !== "undefined" && typeof navigator.mediaDevices?.getUserMedia === "function" && typeof MediaRecorder !== "undefined";

  const cleanup = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    recorderRef.current = null;
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    setIsRecording(false);
    setElapsedSeconds(0);
  }, []);

  const start = useCallback(async () => {
    if (!isSupported) throw new Error("Voice recording isn't supported in this browser.");

    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    streamRef.current = stream;

    const mimeType = pickMimeType();
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    chunksRef.current = [];
    cancelledRef.current = false;
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorderRef.current = recorder;
    recorder.start();

    startedAtRef.current = Date.now();
    setIsRecording(true);
    setElapsedSeconds(0);
    timerRef.current = setInterval(() => setElapsedSeconds((Date.now() - startedAtRef.current) / 1000), 200);
  }, [isSupported]);

  /** Ends the recording and resolves the clip — null if there was nothing to send (e.g. cancel()). */
  const stop = useCallback((): Promise<RecordedAudio | null> => {
    return new Promise((resolve) => {
      const recorder = recorderRef.current;
      if (!recorder) {
        cleanup();
        resolve(null);
        return;
      }

      recorder.onstop = async () => {
        const durationSeconds = (Date.now() - startedAtRef.current) / 1000;
        const wasCancelled = cancelledRef.current;
        const chunks = chunksRef.current;
        const mimeType = recorder.mimeType || "audio/webm";
        cleanup();

        if (wasCancelled || chunks.length === 0) {
          resolve(null);
          return;
        }
        const blob = new Blob(chunks, { type: mimeType });
        const dataUrl = await blobToDataUrl(blob);
        resolve({ dataUrl, type: blob.type, size: blob.size, durationSeconds });
      };
      recorder.stop();
    });
  }, [cleanup]);

  /** Stops and discards — used for the composer's cancel button. */
  const cancel = useCallback(() => {
    cancelledRef.current = true;
    recorderRef.current?.stop();
  }, []);

  return { isSupported, isRecording, elapsedSeconds, start, stop, cancel };
}
