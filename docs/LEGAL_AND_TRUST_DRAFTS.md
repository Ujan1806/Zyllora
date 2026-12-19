# Zyllora — Legal, Trust & Beta Policy Drafts

> **Legal Notice:** These documents are initial drafts prepared for Zyllora's limited public beta. They must be reviewed by qualified legal counsel before claiming formal regulatory compliance (e.g., GDPR, FERPA, CCPA, or commercial SaaS launch).

*(Interactive web versions are published inside the app at `/legal/privacy`, `/legal/terms`, `/legal/ai-disclaimer`, and `/legal/acceptable-use`.)*

---

## 1. Privacy Policy (Draft)

- **Data Collected:** Account email, profile preferences (field of study, preferred explanation mode, learning goal), uploaded academic PDFs, extracted page text, text chunks, vector embeddings, study chat transcripts, quiz attempts, usage quota counters, and voluntary feedback/bug reports.
- **Storage Location & Isolation:** Raw PDFs are stored in a private Supabase Storage bucket (`documents`) scoped by user ID prefix (`{user_id}/...`). Structured data and embeddings live in Supabase PostgreSQL with Row Level Security (RLS) enabled on every user-owned table.
- **AI Provider Processing:** Excerpts relevant to a student's question or quiz request are sent over HTTPS to the configured AI provider (e.g., Google Gemini API or OpenAI-compatible API). Users should check their configured provider tier's data retention terms and avoid uploading confidential/PII documents.
- **User Deletion & Retention:** Deleting a PDF removes the database record, cascades removal of pages, chunks, chat sessions, messages, quizzes, and quiz attempts, and deletes the raw file from storage. Full account deletion requests are handled via `support@zyllora.ai`.

---

## 2. Terms of Service (Draft)

- **Beta Scope:** Provided on an "as is" / "as available" basis for personal educational study during limited public beta.
- **Usage Limits:** Free beta quotas (5 active PDFs, 200 pages/50 MB max per PDF, 50 monthly AI tutor messages, 10 monthly quiz generations) apply to protect reliability and manage cost.
- **Content Rights:** Users retain rights to their own materials and confirm they have educational permission to upload course documents for private study.

---

## 3. AI Limitations Disclaimer (Draft)

- AI-generated explanations and MCQ quizzes can contain errors, omissions, or misread formulas/diagrams.
- Students must cross-check critical academic definitions and numerical derivations against the cited PDF pages.
- Exam Prep practice questions and generated quizzes are illustrative review aids and **never claim to predict official university exam papers**.

---

## 4. Acceptable Use Policy (Draft)

- Use strictly for lawful university learning, research comprehension, and self-assessment.
- Prohibited: uploading malware or sensitive personal/medical/financial records, prompt-injection attacks, attempting cross-user data access, quota circumvention, automated scraping, or abusive traffic.
