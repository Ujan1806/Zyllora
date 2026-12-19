import hashlib
import json
import re
from typing import List, Dict, Any, Type, Optional
import numpy as np
from pydantic import BaseModel

from app.services.ai.base import BaseLLMProvider, BaseEmbeddingProvider
from app.schemas.tutor import TutorResponse, Citation
from app.utils.logger import logger


class MockEmbeddingProvider(BaseEmbeddingProvider):
    """
    Deterministic semantic hash embedding provider for offline development & tests.
    Produces 768-dimensional normalized vectors with real word co-occurrence similarity.
    """

    def __init__(self, dimensions: int = 768):
        self._dimensions = dimensions

    @property
    def dimensions(self) -> int:
        return self._dimensions

    def _hash_word(self, word: str) -> np.ndarray:
        """Projects a word onto a 768-dimensional space deterministically."""
        seed = int(hashlib.md5(word.lower().encode("utf-8")).hexdigest()[:8], 16)
        rng = np.random.RandomState(seed)
        vec = rng.randn(self._dimensions)
        norm = np.linalg.norm(vec)
        return vec / (norm if norm > 0 else 1.0)

    async def get_embedding(self, text: str) -> List[float]:
        words = re.findall(r'\b[a-zA-Z]{3,}\b', text.lower())
        if not words:
            return [0.0] * self._dimensions

        total_vec = np.zeros(self._dimensions)
        for w in words:
            total_vec += self._hash_word(w)

        norm = np.linalg.norm(total_vec)
        if norm > 0:
            total_vec = total_vec / norm

        return total_vec.tolist()

    async def get_embeddings(self, texts: List[str]) -> List[List[float]]:
        return [await self.get_embedding(t) for t in texts]


class MockLLMProvider(BaseLLMProvider):
    """
    Deterministic mock LLM for testing, CI/CD, and offline demonstration.
    Extracts citations from retrieved context and generates structured responses
    tailored to all 6 pedagogical tutoring modes.
    """

    async def generate_text(
        self,
        system_prompt: str,
        user_prompt: str,
        conversation_history: Optional[List[Dict[str, str]]] = None,
        temperature: float = 0.2,
    ) -> str:
        return (
            f"Based on the provided document passages, here is the explanation: {user_prompt[:80]}...\n\n"
            "Key takeaways are highlighted in the source pages cited."
        )

    def _generate_mock_quiz(self, user_prompt: str, schema: Type[BaseModel]) -> BaseModel:
        """Generates deterministic, grounded MCQs from <context_passages> for testing and offline dev."""
        count_match = re.search(r"TARGET QUESTION COUNT:\s*(\d+)", user_prompt)
        target_count = int(count_match.group(1)) if count_match else 5

        diff_match = re.search(r"TARGET DIFFICULTY:\s*(easy|medium|hard)", user_prompt, re.IGNORECASE)
        difficulty = diff_match.group(1).lower() if diff_match else "medium"

        title_match = re.search(r"DOCUMENT TITLE:\s*(.+)", user_prompt)
        doc_title = title_match.group(1).strip() if title_match else "Study Material"

        block_matches = re.findall(
            r"\[Source:\s*Pages?\s*(\d+)(?:-\d+[^\]]*)?\s*\|\s*Chunk ID:\s*([a-zA-Z0-9-]+)\]\s*(.+?)(?=\n\n---\n\n|\n</context_passages>)",
            user_prompt,
            re.DOTALL | re.IGNORECASE,
        )

        if not block_matches:
            return schema(title=f"{doc_title} Quiz", questions=[])

        # Extract candidate keywords & excerpts per source block
        stop = {
            "the", "and", "for", "that", "this", "with", "from", "are", "was", "were",
            "have", "has", "not", "but", "what", "which", "when", "into", "about",
        }
        angles = [
            ("core principle", "best defines the foundational mechanism described", "an unrelated external conjecture", "a reversed causal relationship", "an unsupported historical anecdote"),
            ("primary relationship", "accurately summarizes the relationship emphasized", "a mutually exclusive contradiction", "an arbitrary numerical boundary", "an unmentioned secondary effect"),
            ("key terminology", "correctly interprets the technical concept presented", "a colloquial misconception rejected by the text", "an inverted definition from another field", "an oversimplified approximation"),
            ("practical implication", "follows directly from applying the material", "violates the stated assumptions", "ignores the primary constraint highlighted", "replaces the governing rule with randomness"),
            ("critical distinction", "distinguishes the documented behavior", "equates two opposing processes", "omits the prerequisite condition stated", "treats a special case as a universal exception"),
            ("conceptual analysis", "explains why the observed outcome occurs", "attributes the behavior solely to chance", "assumes zero interaction between variables", "confuses input parameters with final state"),
            ("theoretical foundation", "underpins the model introduced in the reading", "contradicts conservation or structural consistency", "neglects the stated boundary condition", "substitutes an incompatible framework"),
            ("methodological step", "represents a necessary stage in the procedure", "skips verification of core prerequisites", "reverses the sequence required by the text", "discards all measured evidence"),
            ("scope constraint", "identifies a boundary condition noted in the notes", "claims unlimited applicability without constraint", "asserts constant behavior under all extremes", "denies any dependence on system state"),
            ("synthesis question", "integrates the main claim established in the passage", "isolates a fabricated corollary", "overgeneralizes beyond the chapter evidence", "redefines standard notation arbitrarily"),
            ("definition check", "matches the formal characterization stated", "substitutes an unrelated discipline term", "inverts the stated condition", "removes all quantitative meaning"),
            ("application scenario", "best demonstrates the concept in practice", "fails under the stated operating limits", "relies on contradicting premises", "produces an undefined state"),
            ("causal explanation", "accounts for the primary mechanism highlighted", "attributes the effect to an absent variable", "breaks the stated logical dependency", "assumes static equilibrium incorrectly"),
            ("verification focus", "confirms consistency with the passage evidence", "relies on unverified external claims", "misinterprets the governing parameter", "contradicts the cited excerpt directly"),
            ("review checkpoint", "captures a key takeaway verified in the lecture text", "introduces unsupported speculation", "merges two distinct definitions inaccurately", "negates the central theorem"),
        ]

        questions = []
        for i in range(target_count):
            page_str, chunk_id, chunk_text = block_matches[i % len(block_matches)]
            page_num = int(page_str)
            clean_chunk = " ".join(chunk_text.split())
            words = [w for w in re.findall(r"\b[A-Za-z]{4,}\b", clean_chunk) if w.lower() not in stop]
            focus_word = words[i % len(words)] if words else "concept"
            snippet = clean_chunk[:120].strip()
            if len(clean_chunk) > 120:
                snippet += "..."

            angle_label, right_phrase, d1, d2, d3 = angles[i % len(angles)]
            q_text = (
                f"Question {i + 1} ({angle_label}): Based on Page {page_num} discussing '{focus_word}', "
                f"which statement {right_phrase} in the course material?"
            )

            correct_opt = f"It aligns with the documented explanation on Page {page_num}: \"{snippet[:70]}...\"" if len(snippet) > 70 else f"It aligns with Page {page_num}: \"{snippet}\""
            distractors = [
                f"It represents {d1} rather than '{focus_word}'.",
                f"It introduces {d2} unrelated to the text.",
                f"It reflects {d3} not supported by the passage.",
            ]

            correct_idx = i % 4
            options = distractors.copy()
            options.insert(correct_idx, correct_opt)

            questions.append({
                "question_text": q_text,
                "options": options,
                "correct_option_index": correct_idx,
                "explanation": (
                    f"Option {chr(65 + correct_idx)} is correct because Page {page_num} explicitly establishes "
                    f"this point regarding '{focus_word}' ({snippet}). The other options introduce contradictions or unsupported claims."
                ),
                "difficulty": difficulty,
                "source_page": page_num,
                "source_excerpt": snippet if len(snippet) >= 10 else f"Course concept referencing {focus_word} on Page {page_num}.",
                "source_chunk_id": chunk_id,
            })

        return schema(title=f"{doc_title} ({difficulty.title()} Quiz)", questions=questions)

    async def generate_structured(
        self,
        system_prompt: str,
        user_prompt: str,
        schema: Type[BaseModel],
        conversation_history: Optional[List[Dict[str, str]]] = None,
        temperature: float = 0.1,
    ) -> BaseModel:
        if schema.__name__ == "GeneratedQuizPayload":
            return self._generate_mock_quiz(user_prompt, schema)

        # Check if user prompt contains context passages with [Page X] or [Pages X-Y] and [Chunk ID]
        citations = []
        page_matches = re.findall(r'Pages?\s+(\d+)(?:-(\d+))?', user_prompt, re.IGNORECASE)
        chunk_matches = re.findall(r'Chunk\s+ID:\s*([a-zA-Z0-9-]+)', user_prompt)

        extracted_pages = []
        for start_str, end_str in page_matches:
            extracted_pages.append(int(start_str))
            if end_str:
                for p in range(int(start_str) + 1, min(int(end_str), int(start_str) + 3) + 1):
                    extracted_pages.append(p)

        unique_pages = sorted(list(set(extracted_pages)))

        for i, page_num in enumerate(unique_pages[:3]):
            chunk_id = chunk_matches[i] if i < len(chunk_matches) else f"chunk-{page_num}"
            citations.append(
                Citation(
                    page_number=page_num,
                    chunk_id=chunk_id,
                    excerpt=f"Extracted concept referenced on Page {page_num} of the course syllabus.",
                )
            )

        # Detect out-of-scope or empty context
        is_grounded = len(citations) > 0
        top_page = unique_pages[0] if unique_pages else 1

        practice_questions = None
        guiding_questions = None

        if not is_grounded:
            answer = (
                "The uploaded document does not contain sufficient information to answer this question. "
                "I am constrained strictly to your course material and will not invent facts."
            )
            key_points = ["Information not found in uploaded PDF", "Consult course instructor or syllabus"]
            example = None
        else:
            # Pedagogical mode adaptation
            if "SOCRATIC" in system_prompt:
                answer = (
                    f"Let's explore this step by step. Referring to the core concept on Page {top_page}, "
                    "what foundational properties govern how this system behaves? Before calculating the final answer, "
                    "consider what variables are given and what the theoretical definition implies."
                )
                key_points = [
                    f"Fundamental principle introduced on Page {top_page}",
                    "Identify knowns and unknowns before deriving",
                    "Reason through the underlying mechanism",
                ]
                example = "Think of this like balancing an equation: what must remain conserved?"
                guiding_questions = [
                    f"Looking at Page {top_page}, which governing formula applies to this situation?",
                    "What happens to the outcome if the primary parameter is doubled?",
                ]
            elif "EXAM PREPARATION" in system_prompt:
                answer = (
                    f"### High-Yield Exam Review (Page {top_page})\n\n"
                    "**1. Core Academic Definition:**\n"
                    f"The course material (Page {top_page}) defines this as a primary theoretical construct with specific boundary conditions.\n\n"
                    "**2. High-Scoring Answer Structure:**\n"
                    "- **Definition & Scope:** State the formal definition and applicable scope.\n"
                    "- **Mechanistic Derivation:** Walk through the key formula or causal mechanism.\n"
                    "- **Critical Limitations:** Note edge cases or constraints discussed in lecture.\n\n"
                    "*Disclaimer: These practice questions are illustrative review aids derived from the uploaded material and do not predict official university exam questions.*"
                )
                key_points = [
                    f"Key definition from Page {top_page} (high exam relevance)",
                    "Structured three-part academic answer format",
                    "Boundary conditions and common exam pitfalls",
                ]
                example = "Common exam format: 'State the law, explain its mechanism, and outline two limiting assumptions.'"
                practice_questions = [
                    f"State the formal definition provided on Page {top_page} and identify two core components.",
                    "Explain one scenario where this theoretical assumption fails to hold.",
                ]
            elif "STEP-BY-STEP" in system_prompt:
                answer = (
                    f"Here is the step-by-step breakdown based on Page {top_page}:\n\n"
                    "1. **Identify the Core Principle**: Establish the definition and context from the lecture notes.\n"
                    "2. **State Assumptions**: Confirm that the necessary prerequisites and boundary conditions are met.\n"
                    "3. **Derive the Result**: Apply the logical progression as detailed in the course material."
                )
                key_points = [
                    f"Step 1: Core principle established on Page {top_page}",
                    "Step 2: Verification of prerequisites",
                    "Step 3: Systematic logical derivation",
                ]
                example = "Step-by-step walk-through of the sample derivation found in the document."
            elif "BEGINNER" in system_prompt:
                answer = (
                    f"Think of this concept like a daily routine! On Page {top_page}, the document introduces this idea. "
                    "In simple terms, it's just a way to organize and understand how things interact without getting lost in complicated jargon."
                )
                key_points = [
                    f"Intuitive definition from Page {top_page}",
                    "Simplified real-world analogy",
                    "Everyday explanation without heavy jargon",
                ]
                example = "Imagine a library where every book has a specific shelf tag—that's how this indexing functions."
            elif "EXAMPLE-BASED" in system_prompt:
                answer = (
                    f"Let's look at a concrete worked example based on Page {top_page}. "
                    "When applying this theory to an actual scenario, we observe how the inputs directly shape the result."
                )
                key_points = [
                    f"Practical application based on Page {top_page}",
                    "Concrete calculation or scenario breakdown",
                    "Real-world takeaway",
                ]
                example = "Worked example: Given input parameter A=10 and B=5, the resulting output evaluates according to the formula on Page " + str(top_page) + "."
            else: # Detailed
                answer = (
                    f"According to your course material (Page {top_page}), this topic is defined as a fundamental concept. "
                    "The text illustrates this through structured principles, mathematical definitions, and theoretical rigor."
                )
                key_points = [
                    f"Core definition established on Page {top_page}",
                    "Concepts are broken down with academic rigor",
                    "Referenced directly from your lecture material",
                ]
                example = "For instance, consider how this applies to sample problems presented in the chapter exercises."

        response_data = {
            "answer": answer,
            "key_points": key_points,
            "example": example,
            "citations": [c.model_dump() for c in citations],
            "grounded": is_grounded,
            "practice_questions": practice_questions,
            "guiding_questions": guiding_questions,
        }

        return schema(**response_data)
