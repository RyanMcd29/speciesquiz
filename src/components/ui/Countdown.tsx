"use client";

import { useSyncExternalStore } from "react";

type CountdownProps = {
  seconds?: number;
  endsAt?: string | null;
  label?: string;
};

const formatTime = (value: number) => String(value).padStart(2, "0");

function getSecondsLeft(endsAt?: string | null, now = Date.now()) {
  if (!endsAt) {
    return 0;
  }

  return Math.max(0, Math.ceil((new Date(endsAt).getTime() - now) / 1_000));
}

const clockSubscribers = new Set<() => void>();
let clockIntervalId: number | null = null;

function subscribeToClock(callback: () => void) {
  if (typeof window === "undefined") {
    return () => {};
  }

  clockSubscribers.add(callback);

  if (clockSubscribers.size === 1) {
    clockIntervalId = window.setInterval(() => {
      clockSubscribers.forEach((subscriber) => subscriber());
    }, 1_000);
  }

  return () => {
    clockSubscribers.delete(callback);
    if (!clockSubscribers.size && clockIntervalId !== null) {
      window.clearInterval(clockIntervalId);
      clockIntervalId = null;
    }
  };
}

const noopSubscribe = () => () => {};
const zeroSnapshot = () => 0;
const getNow = () => Date.now();

export function Countdown({ seconds, endsAt, label = "Time" }: CountdownProps) {
  const shouldTrack = typeof seconds !== "number" && Boolean(endsAt);
  const now = useSyncExternalStore(
    shouldTrack ? subscribeToClock : noopSubscribe,
    shouldTrack ? getNow : zeroSnapshot,
    zeroSnapshot,
  );

  const displaySeconds =
    typeof seconds === "number" ? seconds : getSecondsLeft(endsAt, now);

  const minutes = Math.floor(displaySeconds / 60);
  const remainder = displaySeconds % 60;

  return (
    <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium uppercase tracking-widest text-slate-100">
      <span className="text-[10px] text-slate-400">{label}</span>
      <span className="font-mono text-sm text-white">
        {formatTime(minutes)}:{formatTime(remainder)}
      </span>
    </div>
  );
}
