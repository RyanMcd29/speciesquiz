import "server-only";

import { supabaseAdmin } from "@/lib/supabase-admin";
import type { SpeciesRow } from "@/lib/types";

export async function getSpeciesPool() {
  const { data, error } = await supabaseAdmin
    .from("species")
    .select(
      "id, image_path, category, common_name, raw_common_name, accepted_scientific_name, raw_scientific_name, verification_status, rank, playable",
    )
    .eq("playable", true)
    .eq("rank", "species")
    .returns<SpeciesRow[]>();

  if (error) {
    throw error;
  }

  return data;
}
