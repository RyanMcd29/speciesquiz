"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import { AppShell } from "@/components/AppShell";
import { RoomLobbyAside } from "@/components/room/RoomLobbyAside";
import { RoomLobbyContent } from "@/components/room/RoomLobbyContent";
import { RoomStageAside } from "@/components/room/RoomStageAside";
import { RoomStageContent } from "@/components/room/RoomStageContent";
import { MAX_QUESTION_COUNT, MIN_QUESTION_COUNT } from "@/lib/room-settings";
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
    "join" | "settings" | "start" | "advance" | "answer" | null
  >(null);
  const [showMobileAside, setShowMobileAside] = useState(false);
  const [draftQuestionCount, setDraftQuestionCount] = useState(MIN_QUESTION_COUNT);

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
  const savedQuestionCount = snapshot?.room.settings.questionCount;

  useEffect(() => {
    if (!stageMode) {
      setShowMobileAside(false);
    }
  }, [stageMode]);

  useEffect(() => {
    if (typeof savedQuestionCount !== "number") {
      return;
    }

    setDraftQuestionCount(savedQuestionCount);
  }, [savedQuestionCount]);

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

  const handleUpdateSettings = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (pendingAction || !snapshot?.room.isHost || snapshot.room.status !== "lobby") {
      return;
    }

    setError("");
    setPendingAction("settings");

    try {
      const response = await postJson<RoomMutationResponse>(
        `/api/rooms/${roomCode}/settings`,
        {
          sessionId: sessionIdRef.current,
          settings: {
            questionCount: draftQuestionCount,
          },
        },
      );
      if (response.snapshot) {
        setSnapshot(response.snapshot);
        setError("");
        return;
      }

      void refreshSnapshot();
    } catch (settingsError) {
      setError(
        settingsError instanceof Error
          ? settingsError.message
          : "Unable to update room settings.",
      );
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
  const questionCountChanged =
    draftQuestionCount !== snapshot.room.settings.questionCount;
  const canAnswer = Boolean(
    snapshot.room.status === "question" &&
      currentQuestion &&
      !currentQuestion.selectedOption &&
      currentPlayer?.eligibleForCurrentQuestion,
  );

  return (
    <AppShell
      mode={stageMode ? "immersive" : "default"}
      aside={
        stageMode ? (
          <RoomStageAside
            roomStatus={snapshot.room.status}
            currentQuestion={currentQuestion}
            playerList={playerList}
            leaderboardEntries={leaderboardEntries}
          />
        ) : (
          <RoomLobbyAside
            playerList={playerList}
            leaderboardEntries={leaderboardEntries}
          />
        )
      }
      showAsideOnMobile={stageMode ? showMobileAside : false}
    >
      {stageMode ? (
        <RoomStageContent
          room={snapshot.room}
          playerCount={snapshot.players.length}
          currentQuestion={currentQuestion}
          optionState={optionState}
          canAnswer={canAnswer}
          pendingAction={pendingAction}
          showMobileAside={showMobileAside}
          onToggleAside={() => setShowMobileAside((value) => !value)}
          onCopyRoomCode={() => navigator.clipboard.writeText(snapshot.room.code)}
          onAnswer={handleAnswer}
          onAdvance={handleAdvance}
          error={error}
        />
      ) : (
        <RoomLobbyContent
          snapshot={snapshot}
          joinNickname={joinNickname}
          pendingAction={pendingAction}
          draftQuestionCount={draftQuestionCount}
          questionCountChanged={questionCountChanged}
          onJoinSubmit={handleJoin}
          onJoinNicknameChange={setJoinNickname}
          onSettingsSubmit={handleUpdateSettings}
          onQuestionCountChange={(value) =>
            setDraftQuestionCount(
              Number.isFinite(value)
                ? Math.max(MIN_QUESTION_COUNT, Math.min(MAX_QUESTION_COUNT, value))
                : MIN_QUESTION_COUNT,
            )
          }
          onStart={handleStart}
          onCopyRoomCode={() => navigator.clipboard.writeText(snapshot.room.code)}
          error={error}
        />
      )}
    </AppShell>
  );
}
