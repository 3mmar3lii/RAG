import { geminiEmbeddings, geminiAnswer } from "./gemini";
import { openaiEmbeddings, openaiAnswer } from "./openai-provider";

type Provider = "gemini" | "openai";

// Both providers cap how many texts one embedding request may carry
const EMBED_BATCH_SIZE = 100;

function getProvider(): Provider {
  const val = (process.env.AI_PROVIDER ?? "gemini").toLowerCase();
  if (val !== "gemini" && val !== "openai") {
    throw new Error(`Unknown AI_PROVIDER="${val}". Choose "gemini" or "openai".`);
  }
  return val as Provider;
}

// Overloads for type safety
export async function getEmbeddings(input: string): Promise<number[]>;
export async function getEmbeddings(input: string[]): Promise<number[][]>;
export async function getEmbeddings(input: string | string[]): Promise<number[] | number[][]> {
  const embed = getProvider() === "openai" ? openaiEmbeddings : geminiEmbeddings;

  if (!Array.isArray(input)) return embed(input);

  const all: number[][] = [];
  for (let i = 0; i < input.length; i += EMBED_BATCH_SIZE) {
    const batch = input.slice(i, i + EMBED_BATCH_SIZE);
    const vectors = (await embed(batch)) as number[][];
    if (vectors.length !== batch.length) {
      throw new Error(`Expected ${batch.length} embeddings, got ${vectors.length}`);
    }
    all.push(...vectors);
  }
  return all;
}

export async function getFinalAnswer({
  chunks,
  prompt,
  question,
}: {
  chunks: string[];
  prompt: string;
  question: string;
}): Promise<string> {
  if (!chunks || !prompt || !question) {
    throw new Error("Cannot complete this process without chunks, prompt, or question provided");
  }
  const provider = getProvider();
  return provider === "openai"
    ? openaiAnswer(chunks, prompt, question)
    : geminiAnswer(chunks, prompt, question);
}
