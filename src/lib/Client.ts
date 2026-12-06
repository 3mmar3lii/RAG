import { createClient } from "@supabase/supabase-js";

export const supabase = createClient(
  process.env.SUBA_BASE_URL!,
  process.env.SUBA_BASE_SECRET_KEY!,
);

interface DataShape {
  content: string;
  metadata: { fileName: string };
  embedding: number[];
}

export interface MatchedDocument {
  content: string;
  fileName?: string;
  similarity?: number;
}

const INSERT_BATCH_SIZE = 200;

// Store Data
export async function StoreChunks(data: DataShape[]) {
  // Insert in batches so a large document does not exceed the request size limit
  for (let i = 0; i < data.length; i += INSERT_BATCH_SIZE) {
    const { error } = await supabase
      .from("documents")
      .insert(data.slice(i, i + INSERT_BATCH_SIZE));
    if (error) throw new Error(error.message);
  }
}

// Delete Data
export async function DeleteBySource(source: string) {
  const { error, data } = await supabase
    .from("documents")
    .delete()
    .contains("metadata", { fileName: source });
  if (error) throw new Error(error.message);
  return data;
}

export async function matchDocuments(
  queryEmbedding: number[],
  matchCount = 5,
): Promise<MatchedDocument[]> {
  const { data, error } = await supabase.rpc("match_documents", {
    query_embedding: queryEmbedding,
    match_count: matchCount,
  });
  if (error) throw new Error(error.message);

  // The RPC returns rows, not plain strings: keep only what the answer step needs
  const rows: unknown[] = Array.isArray(data) ? data : [];
  return rows
    .map((row): MatchedDocument => {
      if (typeof row === "string") return { content: row };
      const r = (row ?? {}) as Record<string, any>;
      return {
        content: typeof r.content === "string" ? r.content : "",
        fileName: r.metadata?.fileName,
        similarity: typeof r.similarity === "number" ? r.similarity : undefined,
      };
    })
    .filter((doc) => doc.content.trim().length > 0);
}
