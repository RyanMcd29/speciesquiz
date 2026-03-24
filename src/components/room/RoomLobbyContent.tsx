import Link from "next/link";
import type { FormEventHandler } from "react";

import { RoomSummary } from "@/components/RoomSummary";
import { formatRoomStatus } from "@/components/room/room-display";
import { MAX_QUESTION_COUNT, MIN_QUESTION_COUNT } from "@/lib/room-settings";
import type { RoomSnapshot } from "@/lib/types";

type RoomLobbyContentProps = {
  snapshot: RoomSnapshot;
  joinNickname: string;
  pendingAction: "join" | "settings" | "start" | "advance" | "answer" | null;
  draftQuestionCount: number;
  questionCountChanged: boolean;
  onJoinSubmit: FormEventHandler<HTMLFormElement>;
  onJoinNicknameChange: (value: string) => void;
  onSettingsSubmit: FormEventHandler<HTMLFormElement>;
  onQuestionCountChange: (value: number) => void;
  onStart: () => void;
  onCopyRoomCode: () => void;
  error?: string;
};

const homeButtonClassName =
  "inline-flex items-center justify-center rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-white transition hover:-translate-y-0.5";
const primaryButtonClassName =
  "inline-flex items-center justify-center rounded-full bg-white px-5 py-3 text-sm font-semibold text-slate-950 transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60";
const outlineButtonClassName =
  "inline-flex items-center justify-center rounded-full border border-white/20 px-5 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60";

function getLobbyHighlight(snapshot: RoomSnapshot) {
  if (snapshot.room.status === "lobby") {
    return snapshot.room.isHost ? "Host: start when ready." : "Waiting for the host.";
  }

  if (snapshot.currentQuestion) {
    return `${snapshot.currentQuestion.responsesCount}/${snapshot.currentQuestion.eligiblePlayers} answered.`;
  }

  return "Match ended.";
}

function getLobbyRoundLabel(snapshot: RoomSnapshot) {
  if (snapshot.room.status === "lobby") {
    return "Waiting to start";
  }

  return `Round ${snapshot.room.currentQuestionIndex + 1} of ${snapshot.room.totalQuestions}`;
}

export function RoomLobbyContent({
  snapshot,
  joinNickname,
  pendingAction,
  draftQuestionCount,
  questionCountChanged,
  onJoinSubmit,
  onJoinNicknameChange,
  onSettingsSubmit,
  onQuestionCountChange,
  onStart,
  onCopyRoomCode,
  error,
}: RoomLobbyContentProps) {
  return (
    <>
      <RoomSummary
        roomCode={snapshot.room.code}
        status={formatRoomStatus(snapshot.room.status)}
        category={snapshot.currentQuestion?.category ?? "full scientific deck"}
        playerCount={snapshot.players.length}
        roundLabel={getLobbyRoundLabel(snapshot)}
        highlight={getLobbyHighlight(snapshot)}
        settings={[
          {
            label: "Questions",
            value: String(snapshot.room.settings.questionCount),
          },
          {
            label: "Round timer",
            value: `${Math.round(snapshot.room.settings.questionDurationMs / 1_000)}s`,
          },
          {
            label: "Reveal",
            value: `${Math.round(snapshot.room.settings.leaderboardDurationMs / 1_000)}s`,
          },
        ]}
      />

      <div className="flex">
        <Link href="/" className={homeButtonClassName}>
          Home
        </Link>
      </div>

      {!snapshot.me && (
        <section className="rounded-[32px] border border-white/10 bg-slate-900/60 p-6 backdrop-blur-xl">
          <div className="mb-4">
            <p className="text-xs uppercase tracking-[0.4em] text-slate-500">Join Room</p>
            <h2 className="mt-2 text-2xl font-semibold text-white">Enter the duel</h2>
          </div>
          <form className="grid gap-4 md:grid-cols-[1fr_auto]" onSubmit={onJoinSubmit}>
            <label className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-400">
                Nickname
              </span>
              <input
                value={joinNickname}
                onChange={(event) => onJoinNicknameChange(event.target.value)}
                className="w-full rounded-2xl border border-white/10 bg-slate-950/50 px-4 py-3 text-base text-white outline-none transition focus:border-cyan-300/60"
                maxLength={24}
              />
            </label>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={pendingAction !== null || joinNickname.trim().length < 2}
                className={primaryButtonClassName}
              >
                {pendingAction === "join" ? "Joining..." : "Join room"}
              </button>
            </div>
          </form>
        </section>
      )}

      {snapshot.room.status === "lobby" && snapshot.me && (
        <section className="rounded-[32px] border border-white/10 bg-slate-900/60 p-6 backdrop-blur-xl">
          <div className="space-y-3">
            <p className="text-xs uppercase tracking-[0.4em] text-slate-500">Lobby</p>
            <h2 className="text-2xl font-semibold text-white">Deck ready</h2>
            <p className="max-w-2xl text-sm text-slate-300">Answer with scientific names.</p>
          </div>
          {snapshot.room.isHost ? (
            <form
              className="mt-6 grid gap-4 md:grid-cols-[minmax(0,1fr)_auto]"
              onSubmit={onSettingsSubmit}
            >
              <label className="space-y-2">
                <span className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-400">
                  Rounds
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={MIN_QUESTION_COUNT}
                  max={MAX_QUESTION_COUNT}
                  value={draftQuestionCount}
                  onChange={(event) => onQuestionCountChange(Number(event.target.value))}
                  className="w-full rounded-2xl border border-white/10 bg-slate-950/50 px-4 py-3 text-base text-white outline-none transition focus:border-cyan-300/60"
                />
                <p className="text-sm text-slate-400">
                  Set the number of rounds before starting the match.
                </p>
              </label>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={pendingAction !== null || !questionCountChanged}
                  className={outlineButtonClassName}
                >
                  {pendingAction === "settings" ? "Saving rounds..." : "Save rounds"}
                </button>
              </div>
            </form>
          ) : (
            <p className="mt-6 text-sm text-slate-300">
              The host sets the round count before the match starts.
            </p>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            {snapshot.room.isHost ? (
              <button
                type="button"
                onClick={onStart}
                disabled={pendingAction !== null || snapshot.players.length < 1}
                className={primaryButtonClassName}
              >
                {pendingAction === "start" ? "Preparing match..." : "Start match"}
              </button>
            ) : (
              <span className="rounded-full border border-white/10 bg-white/5 px-4 py-3 text-sm text-slate-200">
                Waiting for host.
              </span>
            )}
            <button
              type="button"
              onClick={onCopyRoomCode}
              className={outlineButtonClassName}
            >
              Copy room code
            </button>
          </div>
          {pendingAction === "start" && (
            <p className="mt-4 text-sm text-slate-300">Starting match...</p>
          )}
        </section>
      )}

      {error && (
        <section className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
          {error}
        </section>
      )}
    </>
  );
}
