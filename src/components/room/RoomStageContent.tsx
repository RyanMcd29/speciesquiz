import Link from "next/link";
import type { ComponentProps } from "react";

import { AnswerOptions } from "@/components/AnswerOptions";
import { QuestionCard } from "@/components/QuestionCard";
import { StatusPill } from "@/components/ui/StatusPill";
import {
  formatQuestionDifficulty,
  formatRoomStatus,
} from "@/components/room/room-display";
import type { RoomSnapshot } from "@/lib/types";

type RoomStageContentProps = {
  room: RoomSnapshot["room"];
  playerCount: number;
  currentQuestion: RoomSnapshot["currentQuestion"];
  optionState: ComponentProps<typeof AnswerOptions>["options"];
  canAnswer: boolean;
  pendingAction: "join" | "settings" | "start" | "advance" | "answer" | null;
  showMobileAside: boolean;
  onToggleAside: () => void;
  onCopyRoomCode: () => void;
  onAnswer: (selectedOption: string) => void;
  onAdvance: () => void;
  error?: string;
};

const outlineButtonClassName =
  "inline-flex items-center justify-center rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-white transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60";

export function RoomStageContent({
  room,
  playerCount,
  currentQuestion,
  optionState,
  canAnswer,
  pendingAction,
  showMobileAside,
  onToggleAside,
  onCopyRoomCode,
  onAnswer,
  onAdvance,
  error,
}: RoomStageContentProps) {
  return (
    <>
      <section className="rounded-[28px] border border-white/10 bg-slate-900/65 px-5 py-4 shadow-[0_20px_80px] shadow-slate-950/50 backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-[0.4em] text-slate-500">
              Room {room.code}
            </p>
            <div className="flex flex-wrap gap-2">
              <StatusPill
                label={`Round ${room.currentQuestionIndex + 1} of ${room.totalQuestions}`}
                variant="primary"
              />
              <StatusPill label={`${playerCount} players`} variant="muted" />
              <StatusPill
                label={formatRoomStatus(room.status)}
                variant={room.status === "question" ? "accent" : "muted"}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/" className={outlineButtonClassName}>
              Home
            </Link>
            <button
              type="button"
              onClick={onToggleAside}
              aria-expanded={showMobileAside}
              className={outlineButtonClassName}
            >
              {showMobileAside ? "Hide panel" : "Players/Notes"}
            </button>
            <button
              type="button"
              onClick={onCopyRoomCode}
              className={outlineButtonClassName}
            >
              Copy room code
            </button>
          </div>
        </div>
      </section>

      <div className="flex-1 min-h-0">
        {currentQuestion ? (
          <QuestionCard
            speciesName={
              room.status === "question" ? undefined : currentQuestion.commonName || undefined
            }
            scientificName={
              room.status === "question" ? undefined : currentQuestion.scientificName
            }
            questionPrompt={currentQuestion.prompt}
            imageSrc={currentQuestion.imagePath}
            questionType="scientific"
            category={currentQuestion.category}
            difficulty={formatQuestionDifficulty(currentQuestion.verificationStatus)}
            status={room.status === "finished" ? "Final board" : formatRoomStatus(room.status)}
            timer={{
              endsAt: room.phaseEndsAt,
              label: room.status === "leaderboard" ? "Reveal" : "Round",
            }}
            footer={
              <div className="flex h-full min-h-0 flex-col gap-4">
                <div className="flex-1 min-h-0">
                  <AnswerOptions
                    options={optionState}
                    onSelect={onAnswer}
                    isLocked={!canAnswer || pendingAction === "answer"}
                  />
                </div>
                {room.isHost &&
                  (room.status === "question" || room.status === "leaderboard") && (
                    <button
                      type="button"
                      onClick={onAdvance}
                      disabled={pendingAction !== null}
                      className={outlineButtonClassName}
                    >
                      {pendingAction === "advance"
                        ? room.status === "question"
                          ? "Revealing..."
                          : "Loading next..."
                        : room.status === "question"
                          ? "Reveal now"
                          : "Next question"}
                    </button>
                  )}
              </div>
            }
          />
        ) : (
          <section className="flex h-full items-center justify-center rounded-[28px] border border-white/10 bg-slate-900/60 p-6 text-sm text-slate-200 backdrop-blur-xl">
            Final standings locked. Create a new room to play again.
          </section>
        )}
      </div>

      {error && (
        <section className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
          {error}
        </section>
      )}
    </>
  );
}
