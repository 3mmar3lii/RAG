import "dotenv/config";
import express, { NextFunction, Request, Response } from "express";
import multer from "multer";
import { PDFParse } from "pdf-parse";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { getEmbeddings } from "./lib/providers";
import { DeleteBySource, StoreChunks } from "./lib/Client";
import { UserQuery } from "./chat";

const CHUNK_SIZE = 2000;
const CHUNK_OVERLAP = 200;
const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 MB
const PORT = Number(process.env.PORT) || 3000;

const app = express();
app.use(express.json());

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
});

async function IngestFunction(req: Request, res: Response) {
  try {
    if (!req.file) {
      return res.status(400).json({ ok: false, msg: "Client must first upload a file." });
    }

    const source = String(req.file.originalname);
    const isPdf =
      req.file.mimetype === "application/pdf" || source.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      return res.status(400).json({ ok: false, msg: "Only PDF files are supported." });
    }

    // Extract text from PDF
    const parser = new PDFParse({ data: req.file.buffer });
    let text: string;
    try {
      ({ text } = await parser.getText());
    } finally {
      await parser.destroy();
    }
    if (!text.trim()) {
      return res.status(400).json({ ok: false, msg: "File must contain readable text data." });
    }

    // Split text into chunks
    const splitter = new RecursiveCharacterTextSplitter({
      chunkSize: CHUNK_SIZE,
      chunkOverlap: CHUNK_OVERLAP,
    });
    const chunks = (await splitter.splitText(text)).filter((c) => c.trim());

    // Embed first: if this fails, the previously stored version of the file is untouched
    const embeded = await getEmbeddings(chunks);

    const rows = chunks.map((r, idx) => ({
      content: r,
      metadata: { fileName: source },
      embedding: embeded[idx],
    }));

    // Replace the old records for this file with the new chunks
    await DeleteBySource(source);
    await StoreChunks(rows);

    return res.status(200).json({
      ok: true,
      msg: "Document embedded and ingested successfully.",
      data: { source, chunksCount: rows.length },
    });
  } catch (err: unknown) {
    console.error("Ingestion error:", err);
    return res.status(500).json({ ok: false, msg: "Server error during ingestion process." });
  }
}

app.post("/ingest", upload.single("file"), IngestFunction);
app.post("/chat", UserQuery);

// Bad uploads (too large, wrong field name) and malformed JSON bodies end up here
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    const msg =
      err.code === "LIMIT_FILE_SIZE"
        ? "File is too large (max 20 MB)."
        : 'Upload failed. Send the PDF in a form field named "file".';
    return res.status(400).json({ ok: false, msg });
  }
  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({ ok: false, msg: "Request body is not valid JSON." });
  }
  console.error("Unhandled error:", err);
  return res.status(500).json({ ok: false, msg: "Server error." });
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
