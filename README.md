# RAG Assistant

A simple Retrieval-Augmented Generation (RAG) application. You upload PDF documents, then ask questions, and the assistant answers using only the content of those documents.

If the answer is not in the documents, the assistant says it does not know instead of inventing one.

## Use case

**Technical Documentation Assistant** for the Financial AI Assistant system.

- **Problem:** The design of the Financial AI Assistant is described in an architecture document. Developers need quick answers about how a message moves through the system, which service is responsible for what, and which rules must be followed. Reading the whole document for every question is slow.
- **Intended users:** Developers who build or maintain the Financial AI Assistant, and new team members who are learning how it works.
- **What the assistant does:** It answers questions about the system using only the architecture document, and names the source file with every answer.

Example questions:

- What does the Main Backend do when it receives a user message?
- What is Redis used for in this system?
- Which IDs does the Main Backend send to the AI Service?
- Is the AI Service allowed to access the database directly?

## Source documents

The knowledge base is stored in the [documents/](documents/) folder.

| File | Content |
| --- | --- |
| `Financial AI Assistant — Message Flow & Service Responsibilities V2.pdf` | The message flow from the user to the final answer, the responsibilities of each service, the approved tools, and the rules for opening an old conversation |

The test questions and the answers the assistant gave are recorded in [TESTING.md](TESTING.md).

## How it works

**Uploading a document**

1. The PDF is uploaded to the server.
2. The text is extracted from the PDF.
3. The text is split into chunks of 2000 characters with a 200 character overlap.
4. Each chunk is converted into a vector by the embedding model.
5. The chunks and their vectors are stored in the database.

**Asking a question**

1. The question is converted into a vector by the same embedding model.
2. A similarity search finds the 5 chunks closest to the question.
3. The question and those chunks are sent to the generative model.
4. The answer is returned together with the names of the source files.

## Tools used

| Purpose | Tool |
| --- | --- |
| Server | Node.js, TypeScript, Express |
| PDF text extraction | pdf-parse |
| Chunking | LangChain `RecursiveCharacterTextSplitter` |
| Vector database | Supabase (PostgreSQL with pgvector) |
| Embedding model | Gemini `gemini-embedding-001` or OpenAI `text-embedding-3-small` |
| Generative model | Gemini `gemini-3.5-flash-lite` or OpenAI `gpt-4o-mini` |

The provider is chosen with the `AI_PROVIDER` setting. Both embedding models produce vectors of 1536 dimensions.

## Project structure

```
documents/               The PDF files used as the knowledge base
src/
  ingest.ts              Server entry point and the upload endpoint
  chat.ts                The question endpoint and the system prompt
  lib/
    providers.ts         Selects Gemini or OpenAI
    gemini.ts            Gemini embedding and answer calls
    openai-provider.ts   OpenAI embedding and answer calls
    Client.ts            Supabase client: store, delete, and search chunks
README.md                This file
TESTING.md               Test cases and results
```

## Setup

### 1. Requirements

- Node.js 20 or later
- A Supabase project
- An API key for Gemini or OpenAI

### 2. Install dependencies

```bash
npm install
```

### 3. Prepare the database

Run this once in the Supabase SQL editor:

```sql
create extension if not exists vector;

create table documents (
  id bigserial primary key,
  content text,
  metadata jsonb,
  embedding vector(1536)
);

create function match_documents (
  query_embedding vector(1536),
  match_count int default 5
)
returns table (
  id bigint,
  content text,
  metadata jsonb,
  similarity float
)
language sql stable
as $$
  select
    id,
    content,
    metadata,
    1 - (embedding <=> query_embedding) as similarity
  from documents
  order by embedding <=> query_embedding
  limit match_count;
$$;
```

### 4. Add environment variables

Create a file named `.env` in the project root:

```
AI_PROVIDER=gemini
GEMINI_API_KEY=your_gemini_key
OPENAI_API_KEY=your_openai_key
SUBA_BASE_URL=your_supabase_project_url
SUBA_BASE_SECRET_KEY=your_supabase_secret_key
PORT=3000
```

- `AI_PROVIDER` is `gemini` or `openai`. Only the key for the chosen provider is needed.
- `PORT` is optional and defaults to 3000.
- The `.env` file is listed in `.gitignore`. Do not commit it.

## Running

```bash
npm start
```

The server starts on `http://localhost:3000`. Use `npm run dev` to restart automatically when a file changes.

## Usage

### Upload a document

`POST /ingest` with the PDF in a form field named `file`.

```bash
curl -X POST http://localhost:3000/ingest \
  -F "file=@./documents/Financial AI Assistant — Message Flow & Service Responsibilities V2.pdf"
```

Response:

```json
{
  "ok": true,
  "msg": "Document embedded and ingested successfully.",
  "data": { "source": "my-document.pdf", "chunksCount": 12 }
}
```

Only PDF files up to 20 MB are accepted. Uploading a file with the same name again replaces its previous chunks.

### Ask a question

`POST /chat` with a JSON body that contains `message`.

```bash
curl -X POST http://localhost:3000/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "What is this document about?"}'
```

Response:

```json
{
  "answer": "The document is about ...",
  "sources": ["my-document.pdf"]
}
```

## Notes

- Use the same provider for uploading and for asking. Vectors from Gemini and OpenAI are not comparable, so after changing `AI_PROVIDER` the documents must be uploaded again.
- Each question is answered on its own. The assistant does not remember earlier questions.
- The endpoints have no authentication. Run the server locally or behind your own access control.
