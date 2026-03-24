"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";

import { AppShell } from "@/components/AppShell";
import { LandingHero } from "@/components/LandingHero";
import {
  getOrCreateSessionId,
  getSavedNickname,
  normalizeRoomCode,
  saveNickname,
} from "@/lib/session";

const maxDeckSize = 112;

async function postJson<T>(url: string, body: unknown) {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const payload = (await response.json()) as T & { error?: string };

  if (!response.ok) {
    throw new Error(payload.error ?? "Request failed.");
  }

  return payload;
}

function SectionCard({
  title,
  description,
  eyebrow = "Match Flow",
  children,
}: {
  title: string;
  description: string;
  eyebrow?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-[32px] border border-white/10 bg-slate-900/60 p-6 shadow-[0_30px_120px] shadow-slate-950/50 backdrop-blur-xl">
      <div className="mb-6 space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.4em] text-cyan-300/70">
          {eyebrow}
        </p>
        <h2 className="text-2xl font-semibold tracking-tight text-white">{title}</h2>
        <p className="max-w-2xl text-sm text-slate-300">{description}</p>
      </div>
      {children}
    </section>
  );
}

function Input({
  label,
  value,
  onChange,
  maxLength,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength?: number;
}) {
  return (
    <label className="space-y-2">
      <span className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-400">
        {label}
      </span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={maxLength}
        className="w-full rounded-2xl border border-white/10 bg-slate-950/50 px-4 py-3 text-base text-white outline-none transition focus:border-cyan-300/60"
      />
    </label>
  );
}

function NumberInput({
  label,
  value,
  onChange,
  min,
  max,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
}) {
  return (
    <label className="space-y-2">
      <span className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-400">
        {label}
      </span>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full rounded-2xl border border-white/10 bg-slate-950/50 px-4 py-3 text-base text-white outline-none transition focus:border-cyan-300/60"
      />
    </label>
  );
}

function PrimaryButton({
  children,
  disabled,
  type = "button",
}: {
  children: ReactNode;
  disabled?: boolean;
  type?: "button" | "submit";
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      className="inline-flex items-center justify-center rounded-full bg-white px-5 py-3 text-sm font-semibold text-slate-950 transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {children}
    </button>
  );
}

export function HomeClient() {
  const router = useRouter();
  const [nickname, setNickname] = useState(() =>
    typeof window === "undefined" ? "" : getSavedNickname(),
  );
  const [joinNickname, setJoinNickname] = useState(() =>
    typeof window === "undefined" ? "" : getSavedNickname(),
  );
  const [roomCode, setRoomCode] = useState("");
  const [questionCount, setQuestionCount] = useState(20);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  const handleCreateRoom = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    startTransition(async () => {
      try {
        const response = await postJson<{ code: string }>("/api/rooms", {
          nickname,
          sessionId: getOrCreateSessionId(),
          settings: {
            questionCount,
          },
        });

        saveNickname(nickname.trim());
        router.push(`/room/${response.code}`);
      } catch (createError) {
        setError(
          createError instanceof Error ? createError.message : "Unable to create room.",
        );
      }
    });
  };

  const handleJoinRoom = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    startTransition(async () => {
      try {
        const normalizedCode = normalizeRoomCode(roomCode);
        await postJson(`/api/rooms/${normalizedCode}/join`, {
          nickname: joinNickname,
          sessionId: getOrCreateSessionId(),
        });

        saveNickname(joinNickname.trim());
        router.push(`/room/${normalizedCode}`);
      } catch (joinError) {
        setError(joinError instanceof Error ? joinError.message : "Unable to join room.");
      }
    });
  };

  return (
    <AppShell
      hero={
        <LandingHero
          title="Real-time marine trivia."
          description="Create or join a duel and answer scientific names as they appear."
          ctaPrimary={{ label: "Create a room", href: "#create-room" }}
          ctaSecondary={{ label: "Join a match", href: "#join-room" }}
          stats={[
            { value: "112", label: "Species cards" },
            { value: "3", label: "Categories" },
            { value: "Up to 112", label: "Rounds per room" },
          ]}
          accent={
            <div className="space-y-4">
              <p className="text-xs uppercase tracking-[0.4em] text-slate-400">
                Accuracy Gate
              </p>
              <div className="grid gap-3 text-left">
                <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                  Full 112-card catalog
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                  Same-category distractors
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                  Verification badges on live questions
                </div>
              </div>
            </div>
          }
        />
      }
      aside={
        <div className="hidden lg:block space-y-3 text-sm text-slate-300">
          <p className="text-xs uppercase tracking-[0.4em] text-slate-500">How it plays</p>
          <p>
            Join a room and answer scientific-name questions.
          </p>
        </div>
      }
      >
      <SectionCard
        eyebrow="Revision Mode"
        title="Study species one image at a time"
        description="Solo practice with four scientific-name choices."
      >
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
          <div className="space-y-4 text-sm text-slate-300">
            <p>Reveal instantly and keep going until you finish the deck.</p>
            <div className="flex flex-wrap gap-2">
              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold uppercase tracking-[0.3em] text-slate-300">
                4 answer choices
              </span>
              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold uppercase tracking-[0.3em] text-slate-300">
                Same-category distractors
              </span>
              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold uppercase tracking-[0.3em] text-slate-300">
                Fast practice loop
              </span>
            </div>
          </div>
          <div className="flex items-end">
            <Link
              href="/revise"
              className="inline-flex items-center justify-center rounded-full bg-cyan-300 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:-translate-y-0.5"
            >
              Start revision mode
            </Link>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Host a new room"
        description="Pick a nickname and create a room."
      >
        <form
          id="create-room"
          className="grid gap-4 md:grid-cols-[1fr_auto]"
          onSubmit={handleCreateRoom}
        >
          <div className="grid gap-4">
            <Input
              label="Nickname"
              value={nickname}
              onChange={setNickname}
              maxLength={24}
            />
            <NumberInput
              label="Rounds"
              value={questionCount}
              onChange={(value) =>
                setQuestionCount(
                  Number.isFinite(value)
                    ? Math.max(4, Math.min(maxDeckSize, value))
                    : 4,
                )
              }
              min={4}
              max={maxDeckSize}
            />
          </div>
          <div className="flex items-end">
            <PrimaryButton disabled={isPending || nickname.trim().length < 2} type="submit">
              {isPending ? "Creating..." : "Create room"}
            </PrimaryButton>
          </div>
        </form>
      </SectionCard>

      <SectionCard
        title="Join an existing duel"
        description="Enter a code to join."
      >
        <form
          id="join-room"
          className="grid gap-4 lg:grid-cols-[1fr_1fr_auto]"
          onSubmit={handleJoinRoom}
        >
          <Input
            label="Room code"
            value={roomCode}
            onChange={setRoomCode}
            maxLength={6}
          />
          <Input
            label="Nickname"
            value={joinNickname}
            onChange={setJoinNickname}
            maxLength={24}
          />
          <div className="flex items-end">
            <PrimaryButton
              disabled={
                isPending ||
                normalizeRoomCode(roomCode).length !== 6 ||
                joinNickname.trim().length < 2
              }
              type="submit"
            >
              {isPending ? "Joining..." : "Join room"}
            </PrimaryButton>
          </div>
        </form>
      </SectionCard>

      {error && (
        <section className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
          {error}
        </section>
      )}
    </AppShell>
  );
}
