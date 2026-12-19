# Zyllora — AI Quality Evaluation Report (Week 6)

## 1. Evaluation Dataset

Three synthetic, multi-page academic PDFs from distinct disciplines were generated via PyMuPDF (`insert_textbox`) and processed end-to-end through Zyllora's real upload → extraction → chunking → embedding → hybrid retrieval → RAG tutor pipeline (`backend/tests/eval_ai_quality.py`):

1. **Computer Science (Operating Systems)** — 3 pages: Virtual memory & MMU, LRU page replacement, Thrashing & Denning's working set model.
2. **Physics (Thermodynamics)** — 2 pages: First Law (`ΔU = Q - W`), Second Law entropy & Carnot efficiency (`η = 1 - T_c / T_h`).
3. **Biology (Cellular Respiration)** — 2 pages: Glycolysis (cytosol, net 2 ATP), Citric Acid Cycle & Oxidative Phosphorylation (mitochondria, ATP synthase).

Each PDF was evaluated against **5 query categories** (15 queries total):
- `clear_answer` (direct factual lookup)
- `multi_section` (cross-page synthesis)
- `out_of_scope` (unrelated question not covered by the PDF)
- `ambiguous` (short/underspecified wording)
- `citation_accuracy` (verifies exact source page presence)

---

## 2. Measured Baseline Results

Executed via `python tests/eval_ai_quality.py` (using deterministic `MockEmbeddingProvider` + `MockLLMProvider`):

| Metric | Measured Value | Notes |
|---|---|---|
| Total Evaluation Queries | **15** | 3 disciplines × 5 question types |
| Retrieval Relevance Rate | **100.0%** | 12/12 in-scope queries retrieved matching document chunks |
| Citation Accuracy Rate | **100.0%** | All 12 in-scope citations included expected source page(s) |
| Grounding Honesty Rate | **100.0%** | All 3 out-of-scope queries returned `grounded: false` & `citations: []` |
| Unsupported Claims Count | **0** | Zero fabricated pages or out-of-scope citations |
| Pipeline Failure Rate | **0.0%** | 15/15 completed with HTTP 200 |

### Improvement Discovered & Fixed During Evaluation
1. **Multi-Page Citation Regex Bug (`mock_provider.py`):** Previously `re.findall(r'Page\s+(\d+)')` failed to parse chunks formatted as `[Source: Pages 1-2]`, causing false `grounded: false` responses on multi-page chunks. Updated regex to match both `Page X` and `Pages X-Y`.
2. **Hybrid Retrieval Safety Net (`retrieval_service.py`):** Added lexical keyword-overlap fallback when dense vector similarity (`threshold=0.35`) returned zero matches on short/ambiguous queries (e.g., `"How is efficiency limited?"`, `"Where is most ATP produced?"`). Completely unrelated out-of-scope queries (`"French croissants"`, `"1998 World Cup"`, `"Kubernetes autoscaling"`) still returned 0 chunks and `grounded: false`.

---

## 3. Evaluation Limitations (Important)

- **Mock Provider Baseline:** Because live Gemini/OpenAI API keys are not committed in the repository, automated evaluation measures pipeline reliability, retrieval recall, grounding refusal, and citation formatting—**not** live LLM reasoning quality, nuance, or semantic paraphrase hallucination rate.
- **Coarse Short-Doc Citation Granularity:** Short 2–3 page PDFs that fit inside a single 600-word chunk cite the chunk's full page range (`[1, 2, 3]`). Tighter page-level chunk splitting can sharpen single-page precision on short handouts.
- **Re-run with Live Provider:** Once `GEMINI_API_KEY` is configured in `backend/.env`, switch `AI_PROVIDER="gemini"` and run manual human-graded evaluation on real textbooks, scanned decks, and math-heavy PDFs.
