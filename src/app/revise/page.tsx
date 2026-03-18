import type { Metadata } from "next";

import { RevisionClient } from "@/app/revise/revision-client";
import { buildRevisionDeck } from "@/lib/game";
import { getSpeciesPool } from "@/lib/species";

export const metadata: Metadata = {
  title: "Species Revision Mode",
  description:
    "Practice marine species scientific names with image-based multiple choice revision cards.",
};

export const dynamic = "force-dynamic";

export default async function RevisePage() {
  const speciesRows = await getSpeciesPool();
  const questions = buildRevisionDeck(speciesRows);

  return <RevisionClient questions={questions} />;
}
