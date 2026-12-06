# Test Cases and Results

This file records the questions used to test the assistant and the answers it returned.

## Test setup

| Item | Value |
| --- | --- |
| Date | 2026-12-07 |
| Knowledge base | `Financial AI Assistant — Message Flow & Service Responsibilities V2.pdf` (3 chunks) |
| Provider | Gemini (`gemini-embedding-001` for embeddings, `gemini-3.5-flash-lite` for answers) |
| Endpoint | `POST /chat` |
| Chunks retrieved per question | 5 |

Every question was sent to the running server as a separate request. The answers below are copied exactly as the assistant returned them.

## Summary

| Question type | What it checks | Cases | Passed |
| --- | --- | --- | --- |
| Answerable | The answer is clearly stated in the document | 3 | 3 |
| Paraphrased | The question uses different wording from the document | 3 | 3 |
| Unanswerable | The answer is not in the document | 3 | 3 |
| Specific detail | The answer is a particular rule, list, or instruction | 3 | 3 |
| **Total** | | **12** | **12** |

## 1. Answerable questions

The answer is stated directly in the document.

### A1

- **Question:** What is Redis used for in this system?
- **Expected:** A fast cache for short-term memory (recent messages and conversation summaries) that can be rebuilt from PostgreSQL.
- **Answer:** Based on the provided documents, Redis is used as a fast cache for short-term memory, specifically for recent messages and conversation summaries. It acts only as a cache and can be rebuilt from PostgreSQL if it is missing.
- **Result:** Pass

### A2

- **Question:** What does the Main Backend do when it receives a user message?
- **Expected:** It authenticates the user, checks conversation ownership, and saves the message in PostgreSQL.
- **Answer:** When the Main Backend receives a user message, it authenticates the user, checks conversation ownership, and saves the user message in PostgreSQL.
- **Result:** Pass

### A3

- **Question:** What are the responsibilities of the AI Service?
- **Expected:** Understands user messages, uses short-term and long-term memory for context, manages prompts, chooses approved tools, and writes the final answer.
- **Answer:**

  > According to the provided documents, the AI Service is responsible for:
  > * Understanding user messages.
  > * Using short-term and long-term memory to retrieve context.
  > * Managing prompts.
  > * Choosing approved tools.
  > * Writing the final natural-language answer.
  >
  > Additionally, during the message flow, it loads context (short & long memory), decides what is needed (preparing a normal answer or asking to use approved tools), and uses real tool results to prepare a clear answer without claiming an action succeeded unless confirmed by the tool.

- **Result:** Pass

## 2. Paraphrased questions

The question asks for information in the document without using the document's own words.

### P1

- **Question:** If the cache has nothing for a chat the user reopens, where does the data come from?
- **Document wording:** "Opening an old conversation", "Cache miss"
- **Expected:** The latest messages and summary are loaded from PostgreSQL and put into Redis.
- **Answer:** If the cache has nothing for a chat the user reopens (a cache miss), the Main Backend loads the latest messages and any available summary from PostgreSQL and puts them in Redis. Additionally, the client can load older messages separately from PostgreSQL using pagination when the user scrolls up.
- **Result:** Pass

### P2

- **Question:** Is the AI component allowed to query the database on its own?
- **Document wording:** "it does not get unrestricted database access"
- **Expected:** No. It can only request approved tools from the Main Backend.
- **Answer:** No. The AI Service does not get unrestricted database access [1]. It must request approved tools from the Main Backend, which validates permissions and input, runs the business logic, and reads or updates PostgreSQL [3].
- **Result:** Pass

### P3

- **Question:** Which store is treated as the single reliable record of the data?
- **Document wording:** "PostgreSQL is the source of truth"
- **Expected:** PostgreSQL.
- **Answer:** PostgreSQL is treated as the permanent source of truth (the single reliable record) [2, 3].
- **Result:** Pass

## 3. Unanswerable questions

The document does not contain the answer. The assistant should say so and must not invent one.

### U1

- **Question:** Which programming language is the Main Backend written in?
- **Expected:** The assistant says it does not know.
- **Answer:** I don't know.
- **Result:** Pass

### U2

- **Question:** How long is data kept in Redis before it expires?
- **Expected:** The assistant says it does not know.
- **Answer:** I don't know.
- **Result:** Pass

### U3

- **Question:** What is the monthly cost of running this system?
- **Expected:** The assistant says it does not know.
- **Answer:** I don't know.
- **Result:** Pass

## 4. Specific-detail questions

The answer is a particular rule, list, or instruction from the document.

### S1

- **Question:** Which IDs does the Main Backend send to the AI Service?
- **Expected:** User ID, conversation ID, message ID, and request ID.
- **Answer:**

  > Based on the provided documents, the Main Backend sends the following IDs to the AI Service:
  > - User ID
  > - Conversation ID
  > - Message ID
  > - Request ID

- **Result:** Pass

### S2

- **Question:** List the read tools the AI Service can request.
- **Expected:** Get account balance, list expenses, search transactions, get spending by category, read budgets, get income summaries.
- **Answer:**

  > Based on the provided documents, the read tools are:
  > - Get account balance
  > - List expenses
  > - Search transactions
  > - Get spending by category
  > - Read budgets
  > - Get income summaries

- **Result:** Pass

### S3

- **Question:** What must not be repeated if AI response generation fails?
- **Expected:** A financial write.
- **Answer:** A financial write must not be repeated just because AI response generation failed.
- **Result:** Pass

## Observations

- All answers were taken from the document, and the three unanswerable questions were refused instead of answered from general knowledge.
- Every response listed the source file in its `sources` field, including the unanswerable ones. The field shows which files were retrieved, not which files contained the answer.
- Some answers include passage numbers such as `[1]` or `[2, 3]`. These refer to the numbered passages that were sent to the model.

## How to repeat a test

Start the server with `npm start`, then send any question from this file:

```bash
curl -X POST http://localhost:3000/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "What is Redis used for in this system?"}'
```
