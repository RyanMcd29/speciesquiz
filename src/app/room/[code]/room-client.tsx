"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import { AnswerOptions } from "@/components/AnswerOptions";
import { AppShell } from "@/components/AppShell";
import { Leaderboard } from "@/components/Leaderboard";
import { PlayerList } from "@/components/PlayerList";
import { QuestionCard } from "@/components/QuestionCard";
import { RoomSummary } from "@/components/RoomSummary";
import { StatusPill } from "@/components/ui/StatusPill";
import {
  getOrCreateSessionId,
  getSavedNickname,
  normalizeRoomCode,
  saveNickname,
} from "@/lib/session";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";
import type { RoomSnapshot } from "@/lib/types";

type RoomClientProps = {
  code: string;
};

const SNAPSHOT_REFRESH_DEBOUNCE_MS = 250;
type RoomMutationResponse = {
  ok?: boolean;
  code?: string;
  snapshot?: RoomSnapshot;
};
type AnswerMutationResponse = RoomMutationResponse & {
  isCorrect?: boolean;
  scoreAwarded?: number;
};

async function readJson<T>(url: string) {
  const response = await fetch(url, {
    cache: "no-store",
  });
  const payload = (await response.json()) as T & { error?: string };

  if (!response.ok) {
    throw new Error(payload.error ?? "Request failed.");
  }

  return payload;
}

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

async function fetchSnapshot(roomCode: string, sessionId: string) {
  return readJson<RoomSnapshot>(
    `/api/rooms/${roomCode}?sessionId=${encodeURIComponent(sessionId)}`,
  );
}

function formatStatus(status: RoomSnapshot["room"]["status"]) {
  if (status === "lobby") {
    return "Lobby";
  }

  if (status === "question") {
    return "In progress";
  }

  if (status === "leaderboard") {
    return "Reveal";
  }

  return "Finished";
}

function getVerificationVariant(status: string) {
  if (status === "reviewed") {
    return "primary" as const;
  }

  if (status === "verified") {
    return "primary" as const;
  }

  if (status === "needs_review" || status === "corrupt_asset") {
    return "danger" as const;
  }

  return "muted" as const;
}

export function RoomClient({ code }: RoomClientProps) {
  const roomCode = normalizeRoomCode(code);
  const sessionIdRef = useRef("");
  const autoAdvanceRef = useRef("");
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  const [joinNickname, setJoinNickname] = useState(() =>
    typeof window === "undefined" ? "" : getSavedNickname(),
  );
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [pendingAction, setPendingAction] = useState<
    "join" | "start" | "advance" | "answer" | null
  >(null);

  const mountedRef = useRef(true);
  const refreshLockRef = useRef(false);
  const pendingRefreshRef = useRef(false);
  const refreshTimeoutRef = useRef<number | null>(null);
  const latestRefreshRequestRef = useRef(0);

  const refreshSnapshot = useCallback(async (options?: { settleLoading?: boolean }) => {
    if (refreshLockRef.current) {
      pendingRefreshRef.current = true;
      return;
    }

    if (!sessionIdRef.current) {
      return;
    }

    refreshLockRef.current = true;
    pendingRefreshRef.current = false;
    const requestId = latestRefreshRequestRef.current + 1;
    latestRefreshRequestRef.current = requestId;

    try {
      const nextSnapshot = await fetchSnapshot(roomCode, sessionIdRef.current);
      if (!mountedRef.current || requestId !== latestRefreshRequestRef.current) {
        return;
      }
      setSnapshot(nextSnapshot);
      setError("");
    } catch (refreshError) {
      if (mountedRef.current && requestId === latestRefreshRequestRef.current) {
        setError(
          refreshError instanceof Error ? refreshError.message : "Unable to load room.",
        );
      }
    } finally {
      if (
        options?.settleLoading &&
        mountedRef.current &&
        requestId === latestRefreshRequestRef.current
      ) {
        setIsLoading(false);
      }
      refreshLockRef.current = false;
      if (pendingRefreshRef.current) {
        pendingRefreshRef.current = false;
        void refreshSnapshot();
      }
    }
  }, [roomCode]);

  const scheduleSnapshotRefresh = useCallback(
    (immediate = false) => {
      pendingRefreshRef.current = true;

      if (refreshLockRef.current) {
        return;
      }

      if (immediate) {
        if (refreshTimeoutRef.current) {
          window.clearTimeout(refreshTimeoutRef.current);
          refreshTimeoutRef.current = null;
        }
        void refreshSnapshot();
        return;
      }

      if (refreshTimeoutRef.current) {
        return;
      }

      refreshTimeoutRef.current = window.setTimeout(() => {
        refreshTimeoutRef.current = null;
        void refreshSnapshot();
      }, SNAPSHOT_REFRESH_DEBOUNCE_MS);
    },
    [refreshSnapshot],
  );

  useEffect(() => {
    sessionIdRef.current = getOrCreateSessionId();
    setIsLoading(true);
    void refreshSnapshot({ settleLoading: true });
  }, [refreshSnapshot]);

  useEffect(() => {
    return () => {
      mountedRef.current = false;
      if (refreshTimeoutRef.current) {
        window.clearTimeout(refreshTimeoutRef.current);
        refreshTimeoutRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!snapshot?.room.id) {
      return;
    }

    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      .channel(`room-${snapshot.room.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "rooms",
          filter: `id=eq.${snapshot.room.id}`,
        },
        () => {
          scheduleSnapshotRefresh();
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [roomCode, scheduleSnapshotRefresh, snapshot?.room.id]);

  useEffect(() => {
    if (
      !snapshot?.room.isHost ||
      !snapshot.room.phaseEndsAt ||
      (snapshot.room.status !== "question" && snapshot.room.status !== "leaderboard")
    ) {
      return;
    }

    const phaseKey = `${snapshot.room.status}:${snapshot.room.phaseEndsAt}`;
    if (autoAdvanceRef.current === phaseKey) {
      return;
    }

    const remainingMs = new Date(snapshot.room.phaseEndsAt).getTime() - Date.now();

      async function advanceFromTimeout() {
        if (autoAdvanceRef.current === phaseKey) {
          return;
        }

        autoAdvanceRef.current = phaseKey;

        try {
          await postJson(`/api/rooms/${roomCode}/advance`, {
            sessionId: sessionIdRef.current,
          });
          scheduleSnapshotRefresh(true);
        } catch (advanceError) {
          setError(
            advanceError instanceof Error ? advanceError.message : "Unable to advance room.",
          );
        }
      }

    if (remainingMs <= 0) {
      void advanceFromTimeout();
      return;
    }

    const timeoutId = window.setTimeout(() => {
      void advanceFromTimeout();
    }, remainingMs + 50);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [
    roomCode,
    scheduleSnapshotRefresh,
    snapshot?.room.isHost,
    snapshot?.room.phaseEndsAt,
    snapshot?.room.status,
  ]);

  const currentQuestion = snapshot?.currentQuestion ?? null;
  const stageMode = Boolean(snapshot?.me && snapshot.room.status !== "lobby");

  const optionState =
    currentQuestion?.choices.map((choice) => {
      const isSelected = choice.label === currentQuestion.selectedOption;
      const isCorrect = choice.label === currentQuestion.correctOption;
      let status: "correct" | "incorrect" | "pending" | undefined;

      if (currentQuestion.correctOption) {
        if (isCorrect) {
          status = "correct";
        } else if (isSelected) {
          status = "incorrect";
        }
      } else if (isSelected) {
        status = "pending";
      }

      return {
        value: choice.label,
        label: choice.label,
        hint: isSelected ? "Your pick" : undefined,
        status,
      };
    }) ?? [];

  const playerList =
    snapshot?.players.map((player) => ({
      nickname: player.nickname,
      connected: player.connected,
      score: player.score,
      isHost: player.isHost,
      status:
        snapshot.room.status === "question"
          ? player.answeredCurrentQuestion
            ? "Locked"
            : player.eligibleForCurrentQuestion
              ? "Thinking"
              : "Late join"
          : undefined,
    })) ?? [];

  const leaderboardEntries =
    snapshot?.players.map((player) => ({
      nickname: player.nickname,
      score: player.score,
      status: player.connected ? "Connected" : "Offline",
    })) ?? [];

  const handleJoin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (pendingAction) {
      return;
    }

    setError("");
    setPendingAction("join");

    try {
      const response = await postJson<RoomMutationResponse>(`/api/rooms/${roomCode}/join`, {
        nickname: joinNickname,
        sessionId: sessionIdRef.current,
      });

      saveNickname(joinNickname.trim());
      if (response.snapshot) {
        setSnapshot(response.snapshot);
        setError("");
        return;
      }

      scheduleSnapshotRefresh(true);
    } catch (joinError) {
      setError(joinError instanceof Error ? joinError.message : "Unable to join room.");
    } finally {
      setPendingAction(null);
    }
  };

  const handleStart = async () => {
    if (pendingAction) {
      return;
    }

    setError("");
    setPendingAction("start");

    try {
      const response = await postJson<RoomMutationResponse>(`/api/rooms/${roomCode}/start`, {
        sessionId: sessionIdRef.current,
      });
      if (response.snapshot) {
        setSnapshot(response.snapshot);
        setError("");
        return;
      }

      void refreshSnapshot();
    } catch (startError) {
      setError(startError instanceof Error ? startError.message : "Unable to start.");
    } finally {
      setPendingAction(null);
    }
  };

  const handleAdvance = async () => {
    if (pendingAction) {
      return;
    }

    setError("");
    setPendingAction("advance");

    try {
      const response = await postJson<RoomMutationResponse>(
        `/api/rooms/${roomCode}/advance`,
        {
          sessionId: sessionIdRef.current,
        },
      );
      if (response.snapshot) {
        setSnapshot(response.snapshot);
        setError("");
        return;
      }

      void refreshSnapshot();
    } catch (advanceError) {
      setError(
        advanceError instanceof Error ? advanceError.message : "Unable to advance room.",
      );
    } finally {
      setPendingAction(null);
    }
  };

  const handleAnswer = async (selectedOption: string) => {
    if (pendingAction) {
      return;
    }

    setError("");
    setPendingAction("answer");

    setSnapshot((currentSnapshot) => {
      if (
        !currentSnapshot?.currentQuestion ||
        currentSnapshot.currentQuestion.selectedOption
      ) {
        return currentSnapshot;
      }

      return {
        ...currentSnapshot,
        currentQuestion: {
          ...currentSnapshot.currentQuestion,
          selectedOption,
          responsesCount: currentSnapshot.currentQuestion.responsesCount + 1,
        },
        players: currentSnapshot.players.map((player) =>
          player.id === currentSnapshot.me?.id
            ? { ...player, answeredCurrentQuestion: true }
            : player,
        ),
      };
    });

    try {
      const response = await postJson<AnswerMutationResponse>(
        `/api/rooms/${roomCode}/answer`,
        {
          sessionId: sessionIdRef.current,
          selectedOption,
        },
      );
      if (response.snapshot) {
        setSnapshot(response.snapshot);
        setError("");
        return;
      }

      scheduleSnapshotRefresh();
    } catch (answerError) {
      scheduleSnapshotRefresh(true);
      setError(
        answerError instanceof Error ? answerError.message : "Unable to submit answer.",
      );
    } finally {
      setPendingAction(null);
    }
  };

  if (isLoading) {
    return (
      <AppShell>
        <section className="rounded-[32px] border border-white/10 bg-slate-900/60 p-8 text-slate-200 backdrop-blur-xl">
          Loading room...
        </section>
      </AppShell>
    );
  }

  if (!snapshot) {
    return (
      <AppShell>
        <section className="rounded-[32px] border border-rose-500/30 bg-rose-500/10 p-8 text-rose-100">
          {error || "Room unavailable."}
        </section>
      </AppShell>
    );
  }

  const currentPlayer =
    snapshot.players.find((player) => player.id === snapshot.me?.id) ?? null;
  const canAnswer = Boolean(
    snapshot.room.status === "question" &&
      currentQuestion &&
      !currentQuestion.selectedOption &&
      currentPlayer?.eligibleForCurrentQuestion,
  );

  const defaultAside = (
    <div className="space-y-6">
      <PlayerList players={playerList} />
      <Leaderboard entries={leaderboardEntries} />
    </div>
  );

  const stageAside = (
    <div className="space-y-4">
      {snapshot.room.status === "question" ? (
        <PlayerList players={playerList} dense title="Live players" />
      ) : (
        <Leaderboard entries={leaderboardEntries} dense title="Standings" />
      )}

      {currentQuestion && (
        <section className="space-y-3 rounded-[24px] border border-white/10 bg-slate-900/30 p-4 backdrop-blur-xl">
          <p className="text-xs font-semibold uppercase tracking-[0.4em] text-slate-400">
            Catalog Notes
          </p>
          <div className="flex flex-wrap gap-2">
            <StatusPill
              label={currentQuestion.verificationStatus.replaceAll("_", " ")}
              variant={getVerificationVariant(currentQuestion.verificationStatus)}
            />
            <StatusPill
              label={`Rank: ${currentQuestion.rank}`}
              variant={currentQuestion.rank === "species" ? "muted" : "danger"}
            />
            {currentQuestion.scientificNameSource !== "accepted" && (
              <StatusPill
                label={
                  currentQuestion.scientificNameSource === "raw"
                    ? "Raw-name fallback"
                    : "Synthetic fallback"
                }
                variant="accent"
              />
            )}
          </div>
          <p className="text-sm text-slate-300">{currentQuestion.description}</p>
          {snapshot.room.status !== "question" && (
            <PlayerList players={playerList} dense title="Players" />
          )}
        </section>
      )}
    </div>
  );

  return (
    <AppShell
      mode={stageMode ? "immersive" : "default"}
      aside={stageMode ? stageAside : defaultAside}
    >
      {stageMode ? (
        <>
          <section className="rounded-[28px] border border-white/10 bg-slate-900/65 px-5 py-4 shadow-[0_20px_80px] shadow-slate-950/50 backdrop-blur-xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-2">
                <p className="text-xs uppercase tracking-[0.4em] text-slate-500">
                  Room {snapshot.room.code}
                </p>
                <div className="flex flex-wrap gap-2">
                  <StatusPill
                    label={`Round ${snapshot.room.currentQuestionIndex + 1} of ${snapshot.room.totalQuestions}`}
                    variant="primary"
                  />
                  <StatusPill
                    label={`${snapshot.players.length} players`}
                    variant="muted"
                  />
                  <StatusPill
                    label={formatStatus(snapshot.room.status)}
                    variant={
                      snapshot.room.status === "question" ? "accent" : "muted"
                    }
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/"
                  className="inline-flex items-center justify-center rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-white transition hover:-translate-y-0.5"
                >
                  Home
                </Link>
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(snapshot.room.code)}
                  className="inline-flex items-center justify-center rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-white transition hover:-translate-y-0.5"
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
                  snapshot.room.status === "question"
                    ? undefined
                    : currentQuestion.commonName || undefined
                }
                scientificName={
                  snapshot.room.status === "question"
                    ? undefined
                    : currentQuestion.scientificName
                }
                questionPrompt={currentQuestion.prompt}
                imageSrc={currentQuestion.imagePath}
                questionType="scientific"
                category={currentQuestion.category}
                difficulty={
                  currentQuestion.verificationStatus === "reviewed" ||
                  currentQuestion.verificationStatus === "verified"
                    ? undefined
                    : currentQuestion.verificationStatus.replaceAll("_", " ")
                }
                status={
                  snapshot.room.status === "finished"
                    ? "Final board"
                    : formatStatus(snapshot.room.status)
                }
                timer={{
                  endsAt: snapshot.room.phaseEndsAt,
                  label: snapshot.room.status === "leaderboard" ? "Reveal" : "Round",
                }}
                footer={
                  <div className="flex h-full min-h-0 flex-col gap-4">
                    <div className="flex-1 min-h-0">
                      <AnswerOptions
                        options={optionState}
                        onSelect={handleAnswer}
                        isLocked={!canAnswer || pendingAction === "answer"}
                      />
                    </div>
                    {snapshot.room.isHost &&
                      (snapshot.room.status === "question" ||
                        snapshot.room.status === "leaderboard") && (
                        <button
                          type="button"
                          onClick={handleAdvance}
                          disabled={pendingAction !== null}
                          className="inline-flex items-center justify-center rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-white transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {pendingAction === "advance"
                            ? snapshot.room.status === "question"
                              ? "Revealing..."
                              : "Loading next..."
                            : snapshot.room.status === "question"
                              ? "Reveal now"
                              : "Next question"}
                        </button>
                      )}
                  </div>
                }
              />
            ) : (
              <section className="flex h-full items-center justify-center rounded-[28px] border border-white/10 bg-slate-900/60 p-6 text-sm text-slate-200 backdrop-blur-xl">
                Final standings are locked in. Create a new room from the home screen to play again.
              </section>
            )}
          </div>

          {error && (
            <section className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
              {error}
            </section>
          )}
        </>
      ) : (
        <>
          <RoomSummary
            roomCode={snapshot.room.code}
            status={formatStatus(snapshot.room.status)}
            category={currentQuestion ? currentQuestion.category : "full scientific deck"}
            playerCount={snapshot.players.length}
            roundLabel={
              snapshot.room.status === "lobby"
                ? "Waiting to start"
                : `Round ${snapshot.room.currentQuestionIndex + 1} of ${snapshot.room.totalQuestions}`
            }
            highlight={
              snapshot.room.status === "lobby"
                ? snapshot.room.isHost
                  ? "You are the host. Start whenever the lobby is ready."
                  : "The host will launch the first question."
                : currentQuestion
                  ? `${currentQuestion.responsesCount} of ${currentQuestion.eligiblePlayers} eligible players have responded.`
                  : "The match has ended."
            }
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
            <Link
              href="/"
              className="inline-flex items-center justify-center rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-white transition hover:-translate-y-0.5"
            >
              Home
            </Link>
          </div>

          {!snapshot.me && (
            <section className="rounded-[32px] border border-white/10 bg-slate-900/60 p-6 backdrop-blur-xl">
              <div className="mb-4">
                <p className="text-xs uppercase tracking-[0.4em] text-slate-500">Join Room</p>
                <h2 className="mt-2 text-2xl font-semibold text-white">
                  Enter this scientific-name duel
                </h2>
              </div>
              <form className="grid gap-4 md:grid-cols-[1fr_auto]" onSubmit={handleJoin}>
                <label className="space-y-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-400">
                    Nickname
                  </span>
                  <input
                    value={joinNickname}
                    onChange={(event) => setJoinNickname(event.target.value)}
                    className="w-full rounded-2xl border border-white/10 bg-slate-950/50 px-4 py-3 text-base text-white outline-none transition focus:border-cyan-300/60"
                    maxLength={24}
                  />
                </label>
                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={pendingAction !== null || joinNickname.trim().length < 2}
                    className="inline-flex items-center justify-center rounded-full bg-white px-5 py-3 text-sm font-semibold text-slate-950 transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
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
                <h2 className="text-2xl font-semibold text-white">
                  The full 112-card scientific-name deck is loaded.
                </h2>
                <p className="max-w-2xl text-sm text-slate-300">
                  Every round uses the species image and asks for the recorded scientific name.
                  Full-catalog questions can include review-needed or fallback-name entries, and
                  the live stage will flag those when they appear.
                </p>
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                {snapshot.room.isHost ? (
                  <button
                    type="button"
                    onClick={handleStart}
                    disabled={pendingAction !== null || snapshot.players.length < 1}
                    className="inline-flex items-center justify-center rounded-full bg-white px-5 py-3 text-sm font-semibold text-slate-950 transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {pendingAction === "start" ? "Preparing match..." : "Start match"}
                  </button>
                ) : (
                  <span className="rounded-full border border-white/10 bg-white/5 px-4 py-3 text-sm text-slate-200">
                    Waiting for the host to start the game.
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(snapshot.room.code)}
                  className="inline-flex items-center justify-center rounded-full border border-white/20 px-5 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5"
                >
                  Copy room code
                </button>
              </div>
              {pendingAction === "start" && (
                <p className="mt-4 text-sm text-slate-300">
                  Building the question deck and opening the first round.
                </p>
              )}
            </section>
          )}

          {error && (
            <section className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
              {error}
            </section>
          )}
        </>
      )}
    </AppShell>
  );
}
