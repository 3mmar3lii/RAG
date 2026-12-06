import "dotenv/config";
import { getFinalAnswer, getEmbeddings } from "./lib/providers";
import { matchDocuments } from "./lib/Client";

const SYSTEM_PROMPT = `You are a helpful assistant that answers questions about the user's documents.

Rules:
- Answer using only the numbered passages in the context. Do not use outside knowledge.
- If the passages do not contain the answer, say you don't know. Do not guess.
- If the passages only partly answer the question, give the part they support and say what is missing.
- Be direct and concise. Keep exact numbers, names and dates as written in the passages.
- Answer in the same language as the question.`;

const NO_CONTEXT_ANSWER =
  "I don't know. I couldn't find anything about that in the uploaded documents.";

export async function UserQuery(req: any, res: any) {
  try {
    const rawMsg =
      typeof req.body === "string"
        ? req.body
        : req.body?.message || req.body?.query;

    if (!rawMsg || typeof rawMsg !== "string" || !rawMsg.trim()) {
      return res.status(400).json({ error: "Send a valid message!" });
    }
    const userQueryMsg = rawMsg.trim();

    // 1. Embed the message into a vector
    const embededResult = await getEmbeddings(userQueryMsg);

    // 2. Get matching chunks from the database
    const docs = await matchDocuments(embededResult);
    if (docs.length === 0) {
      return res.status(200).json({ answer: NO_CONTEXT_ANSWER, sources: [] });
    }

    // 3. Send the message and chunks to the selected provider
    const chunks = docs.map(
      (doc, idx) =>
        `[${idx + 1}]${doc.fileName ? ` (source: ${doc.fileName})` : ""}\n${doc.content}`,
    );
    const finalAnswer = await getFinalAnswer({
      chunks,
      prompt: SYSTEM_PROMPT,
      question: userQueryMsg,
    });

    // 4. Return the answer with the files it was drawn from
    const sources = [...new Set(docs.map((doc) => doc.fileName).filter(Boolean))];
    return res.status(200).json({ answer: finalAnswer, sources });
  } catch (err) {
    console.error("Server Error:", err);
    return res.status(500).json({ error: "Error in User Query Message" });
  }
}
