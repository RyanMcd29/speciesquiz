"use client";

import Link from "next/link";
import { useState } from "react";

import { AnswerOptions } from "@/components/AnswerOptions";
import { AppShell } from "@/components/AppShell";
import { QuestionCard } from "@/components/QuestionCard";
import { StatusPill } from "@/components/ui/StatusPill";
import type { RevisionQuestion, SpeciesCategory } from "@/lib/types";

const categoryOptions: Array<{
  value: SpeciesCategory | "all";
  label: string;
  description: string;
}> = [
  {
    value: "all",
    label: "All species",
    description: "Run through the full mixed deck.",
  },
  {
    value: "fish",
    label: "Fish",
    description: "Focus on body shape, fins, and markings.",
  },
  {
    value: "invertebrate",
    label: "Invertebrates",
    description: "Practice texture, symmetry, and appendages.",
  },
  {
    value: "seaweed",
    label: "Seaweed",
    description: "Study blades, fronds, and overall silhouette.",
  },
];

function formatVerificationStatus(status: string) {
  return status.replaceAll("_", " ");
}

function formatScientificNameSource(source: RevisionQuestion["scientificNameSource"]) {
  if (source === "accepted") {
    return "Accepted name";
  }

  if (source === "raw") {
    return "Raw-name fallback";
  }

  return "Synthetic fallback";
}

function getDifficulty(status: string) {
  if (status === "reviewed" || status === "verified") {
    return undefined;
  }

  return formatVerificationStatus(status);
}

export function RevisionClient({ questions }: { questions: RevisionQuestion[] }) {
  const [activeCategory, setActiveCategory] = useState<SpeciesCategory | "all">("all");
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);

  const filteredQuestions = questions.filter(
    (question) => activeCategory === "all" || question.category === activeCategory,
  );
  const isComplete = questionIndex >= filteredQuestions.length;
  const currentQuestion = isComplete ? null : filteredQuestions[questionIndex] ?? null;
  const answeredCurrentQuestion = Boolean(selectedOption && currentQuestion);
  const accuracy = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;
  const activeCategoryMeta =
    categoryOptions.find((option) => option.value === activeCategory) ?? categoryOptions[0];

  const optionState =
    currentQuestion?.choices.map((choice) => {
      const isSelected = choice.label === selectedOption;
      const isCorrect = choice.label === currentQuestion.correctOption;
      let status: "correct" | "incorrect" | undefined;
      let hint: string | undefined;

      if (selectedOption) {
        if (isCorrect) {
          status = "correct";
          hint = "Correct answer";
        } else if (isSelected) {
          status = "incorrect";
          hint = "Your pick";
        }
      }

      return {
        value: choice.label,
        label: choice.label,
        hint,
        status,
      };
    }) ?? [];

  function resetSession(nextCategory: SpeciesCategory | "all" = activeCategory) {
    setActiveCategory(nextCategory);
    setQuestionIndex(0);
    setSelectedOption(null);
    setAnsweredCount(0);
    setCorrectCount(0);
  }

  function handleCategoryChange(nextCategory: SpeciesCategory | "all") {
    resetSession(nextCategory);
  }

  function handleSelect(option: string) {
    if (!currentQuestion || selectedOption) {
      return;
    }

    setSelectedOption(option);
    setAnsweredCount((count) => count + 1);

    if (option === currentQuestion.correctOption) {
      setCorrectCount((count) => count + 1);
    }
  }

  function handleAdvance() {
    if (!currentQuestion) {
      return;
    }

    setSelectedOption(null);
    setQuestionIndex((index) => index + 1);
  }

  const aside = (
    <div className="space-y-4">
      <section className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.4em] text-slate-400">
          Solo Revision
        </p>
        <h2 className="text-2xl font-semibold text-white">{activeCategoryMeta.label}</h2>
        <p className="text-sm text-slate-300">{activeCategoryMeta.description}</p>
      </section>

      <section className="space-y-3 rounded-[24px] border border-white/10 bg-slate-900/30 p-4 backdrop-blur-xl">
        <p className="text-xs font-semibold uppercase tracking-[0.4em] text-slate-400">
          Focus Deck
        </p>
        <div className="grid gap-2">
          {categoryOptions.map((option) => {
            const isActive = option.value === activeCategory;

            return (
              <button
                type="button"
                key={option.value}
                onClick={() => handleCategoryChange(option.value)}
                className={`rounded-2xl border px-4 py-3 text-left text-sm transition ${
                  isActive
                    ? "border-cyan-400/50 bg-cyan-500/10 text-cyan-100"
                    : "border-white/10 bg-white/5 text-slate-200 hover:border-white/30"
                }`}
              >
                <span className="block text-base font-semibold">{option.label}</span>
                <span className="mt-1 block text-xs uppercase tracking-[0.2em] text-slate-400">
                  {option.value === "all"
                    ? `${questions.length} cards`
                    : `${questions.filter((question) => question.category === option.value).length} cards`}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-3 rounded-[24px] border border-white/10 bg-slate-900/30 p-4 backdrop-blur-xl">
        <p className="text-xs font-semibold uppercase tracking-[0.4em] text-slate-400">
          Session Stats
        </p>
        <div className="flex flex-wrap gap-2">
          <StatusPill
            label={`${Math.min(questionIndex + (isComplete ? 0 : 1), filteredQuestions.length)} of ${filteredQuestions.length}`}
            variant="primary"
          />
          <StatusPill label={`${correctCount}/${answeredCount} correct`} variant="accent" />
          <StatusPill label={`${accuracy}% accuracy`} variant="muted" />
        </div>
        <p className="text-sm text-slate-300">
          {isComplete
            ? "This revision run is complete. Restart the deck or switch categories for another pass."
            : "Each card keeps distractors in the same category where possible, so the recall stays realistic."}
        </p>
      </section>

      <div className="flex flex-wrap gap-2">
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-white transition hover:-translate-y-0.5"
        >
          Home
        </Link>
        <button
          type="button"
          onClick={() => resetSession()}
          className="inline-flex items-center justify-center rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-white transition hover:-translate-y-0.5"
        >
          Restart deck
        </button>
      </div>
    </div>
  );

  return (
    <AppShell mode="immersive" aside={aside}>
      <section className="rounded-[28px] border border-white/10 bg-slate-900/65 px-5 py-4 shadow-[0_20px_80px] shadow-slate-950/50 backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-[0.4em] text-slate-500">Revision Mode</p>
            <div className="flex flex-wrap gap-2">
              <StatusPill label="Image to scientific name" variant="primary" />
              <StatusPill label="4 answer choices" variant="muted" />
              <StatusPill label="Same-category distractors" variant="accent" />
            </div>
          </div>
          <p className="max-w-xl text-sm text-slate-300">
            Work through the deck at your own pace, reveal the answer immediately, and keep
            moving until you have revised every species in the selected category.
          </p>
        </div>
      </section>

      <div className="flex-1 min-h-0">
        {currentQuestion ? (
          <QuestionCard
            speciesName={answeredCurrentQuestion ? currentQuestion.commonName : undefined}
            scientificName={answeredCurrentQuestion ? currentQuestion.scientificName : undefined}
            questionPrompt={currentQuestion.prompt}
            imageSrc={currentQuestion.imagePath}
            questionType="scientific"
            category={currentQuestion.category}
            difficulty={getDifficulty(currentQuestion.verificationStatus)}
            status={`Card ${questionIndex + 1} of ${filteredQuestions.length}`}
            footer={
              <div className="flex h-full min-h-0 flex-col gap-4">
                <div className="flex-1 min-h-0">
                  <AnswerOptions
                    options={optionState}
                    onSelect={handleSelect}
                    isLocked={answeredCurrentQuestion}
                  />
                </div>

                {answeredCurrentQuestion && (
                  <section className="space-y-3 rounded-[24px] border border-white/10 bg-white/5 px-4 py-4 text-sm text-slate-200">
                    <div className="flex flex-wrap gap-2">
                      <StatusPill
                        label={
                          selectedOption === currentQuestion.correctOption
                            ? "Correct"
                            : "Answer revealed"
                        }
                        variant={
                          selectedOption === currentQuestion.correctOption
                            ? "primary"
                            : "danger"
                        }
                      />
                      <StatusPill
                        label={formatScientificNameSource(currentQuestion.scientificNameSource)}
                        variant="muted"
                      />
                      <StatusPill
                        label={`Verification: ${formatVerificationStatus(
                          currentQuestion.verificationStatus,
                        )}`}
                        variant="muted"
                      />
                    </div>
                    <div className="space-y-1">
                      <p className="text-lg font-semibold text-white">
                        {currentQuestion.scientificName}
                      </p>
                      <p className="text-sm text-slate-300">{currentQuestion.commonName}</p>
                    </div>
                    <p className="text-sm text-slate-300">{currentQuestion.description}</p>
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={handleAdvance}
                        className="inline-flex items-center justify-center rounded-full bg-white px-5 py-3 text-sm font-semibold text-slate-950 transition hover:-translate-y-0.5"
                      >
                        {questionIndex + 1 >= filteredQuestions.length
                          ? "Finish deck"
                          : "Next species"}
                      </button>
                    </div>
                  </section>
                )}
              </div>
            }
          />
        ) : (
          <section className="flex h-full items-center justify-center rounded-[28px] border border-white/10 bg-slate-900/60 p-6 text-slate-200 backdrop-blur-xl">
            <div className="max-w-2xl space-y-4 text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.4em] text-slate-400">
                Deck Complete
              </p>
              <h1 className="text-3xl font-semibold text-white sm:text-4xl">
                Revision run finished
              </h1>
              <div className="flex flex-wrap justify-center gap-2">
                <StatusPill label={`${filteredQuestions.length} cards reviewed`} variant="primary" />
                <StatusPill label={`${correctCount}/${answeredCount} correct`} variant="accent" />
                <StatusPill label={`${accuracy}% accuracy`} variant="muted" />
              </div>
              <p className="text-sm text-slate-300">
                Restart this deck for another pass, or jump to a specific category from the focus
                panel to keep drilling the species that still need repetition.
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => resetSession()}
                  className="inline-flex items-center justify-center rounded-full bg-white px-5 py-3 text-sm font-semibold text-slate-950 transition hover:-translate-y-0.5"
                >
                  Restart this deck
                </button>
                <Link
                  href="/"
                  className="inline-flex items-center justify-center rounded-full border border-white/20 px-5 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5"
                >
                  Back home
                </Link>
              </div>
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
