import logging
import re
from typing import Optional

from src.llm.gemini_client import GeminiClient

logger = logging.getLogger("intellidesk.refiner")


def _deterministic_trim(text: str) -> str:
    """
    Deterministic sanitizer that strips internal company citations, clause/section
    heading numbers, policy handbook names, and internal RAG review disclaimers
    while preserving coverage details, numbers, markdown structure, and sign-offs.
    """
    if not text or not text.strip():
        return text

    out = text

    # 1. Remove bracketed RAG numeric citations like [1], [2], [3, 4, 5]
    out = re.sub(r"\s*\[\s*\d+(?:\s*,\s*\d+)*\s*\]", "", out)

    # 2. Convert "Under Clause 1 (Liability Coverage)" -> "Under Liability Coverage"
    out = re.sub(
        r"\b(Under|under|Per|per|In|in)\s+(?:Clause|Section|Sub-?section|Sub-?clause|Article|Heading|Paragraph)\s+[A-Za-z0-9.()-]+\s*\(([^)]+)\)",
        r"\1 \2",
        out,
    )

    # 3. Rewrite handbook mentions cleanly
    out = re.sub(
        r",?\s*(?:here are the details )?(?:based on|according to|as detailed in|as stated in|from)\s+(?:our|the|current|provided)?\s*(?:Vehicle\s+Insurance\s+)?Policy\s+Handbook(?:\s*\([^)]*\))?(?:\s+text)?",
        " under your policy terms",
        out,
        flags=re.IGNORECASE,
    )
    out = re.sub(
        r"\bas detailed in (?:the|our) handbook\b",
        "under your coverage terms",
        out,
        flags=re.IGNORECASE,
    )
    out = re.sub(
        r"\b(?:our|the|provided|current)\s+(?:Vehicle\s+Insurance\s+)?Policy\s+Handbook(?:\s*\([^)]*\))?(?:\s+text)?\b",
        "your policy coverage details",
        out,
        flags=re.IGNORECASE,
    )
    out = re.sub(r"\b(?:the|our)\s+handbook\b", "your policy terms", out, flags=re.IGNORECASE)

    # 4. Rewrite remaining "under Clause 3" / "under Section 2.1" references
    out = re.sub(
        r"\b(covered|excluded|available|applicable|provided|settled|payable)\s+(?:under|per)\s+(?:Clause|Section|Sub-?section|Sub-?clause|Article|Heading)\s+[A-Za-z0-9.()-]+",
        r"\1 under your policy",
        out,
        flags=re.IGNORECASE,
    )
    out = re.sub(
        r"\b(?:Under|Per|In)\s+(?:Clause|Section|Sub-?section|Sub-?clause|Article|Heading)\s+[A-Za-z0-9.()-]+\s*,?\s*",
        "Under your policy, ",
        out,
    )
    out = re.sub(
        r"\b(?:Clause|Section|Sub-?section|Sub-?clause|Article|Heading)\s+[A-Za-z0-9]+(?:\.[A-Za-z0-9]+)*(?:\([a-zA-Z0-9]+\))?\s*(?:\([^)]+\))?",
        "",
        out,
        flags=re.IGNORECASE,
    )

    # 5. Soften internal RAG gap / review-flagging phrasing into customer-friendly updates
    out = re.sub(
        r"\*?Note:\s*(?:The provided|Your policy coverage details|The current)\s+[^.\n]*does not contain[^.\n]*\.\*?",
        "Note: Specific claim-filing steps and exact valuation sub-limits for your scenario are currently being confirmed by our support specialists.",
        out,
        flags=re.IGNORECASE,
    )
    out = re.sub(
        r"Because (?:your policy coverage details|your policy terms|the handbook) lacks?[^.\n]*?,\s*this portion of your inquiry is flagged for human staff review\.?",
        "Our team is reviewing those specific procedural and valuation details for your request and will share a follow-up update shortly.",
        out,
        flags=re.IGNORECASE,
    )
    out = re.sub(
        r"Your inquiry has been flagged for human staff review to confirm internal policy service procedures\.?",
        "Our support specialists are reviewing your request and will follow up with the complete details shortly.",
        out,
        flags=re.IGNORECASE,
    )
    out = re.sub(
        r"\bflagged for human staff review\b",
        "under review by our support specialists",
        out,
        flags=re.IGNORECASE,
    )
    out = re.sub(
        r"\bto confirm internal policy service procedures\b",
        "to confirm the exact details for your policy",
        out,
        flags=re.IGNORECASE,
    )

    # 6. Clean up whitespace/punctuation artifacts per line while preserving paragraph breaks
    cleaned_lines = []
    for line in out.splitlines():
        line = re.sub(r"[ \t]{2,}", " ", line)
        line = re.sub(r"\s+([.,;:])", r"\1", line)
        line = re.sub(r",\s*,", ",", line)
        line = re.sub(r":\s*under your policy terms\s*:", ":", line, flags=re.IGNORECASE)
        line = re.sub(r"(under your policy terms)\s+\1", r"\1", line, flags=re.IGNORECASE)
        cleaned_lines.append(line.rstrip())

    refined = "\n".join(cleaned_lines)
    refined = re.sub(r"\n{3,}", "\n\n", refined).strip()
    return refined


def refine_customer_response(
    raw_answer: str,
    customer_name: Optional[str] = None,
    policy_number: Optional[str] = None,
) -> str:
    """
    Customer-Facing Response Refining AI Layer.
    Trims internal policy citations ([1], [2]), clause/section/heading numbers,
    internal policy handbook document references, and internal escalation flags
    before dispatching the final response to the Customer Portal.
    """
    if not raw_answer or not raw_answer.strip():
        return raw_answer

    gemini = GeminiClient()
    if gemini.client is not None:
        system_prompt = (
            "You are the Customer Communication Refiner Agent for NorthBridge Assurance.\n"
            "Your job is to polish an internal support draft into a clean, empathetic, customer-ready message "
            "BEFORE it is sent to the customer.\n\n"
            "STRICT RULES:\n"
            "1. REMOVE all internal references that a customer should not see:\n"
            "   - Bracketed citation numbers like [1], [2], [3, 4, 5].\n"
            "   - Clause numbers, section numbers, subsection labels, heading numbers, or article numbers "
            "(e.g., rewrite 'Under Clause 1 (Liability Coverage)' as 'Under your Liability Coverage', and "
            "'COVERED under Clause 3' as 'COVERED under your policy').\n"
            "   - Mentions of internal document names like 'Policy Handbook', 'Vehicle Insurance Policy Handbook (Session 2026-2027)', "
            "'handbook text', or 'internal policy service procedures'.\n"
            "   - Internal workflow notes like 'flagged for human staff review' or 'Because the handbook lacks...'; "
            "if anything needs manual follow-up, phrase it warmly as 'Our support team is reviewing these specific details "
            "for your policy and will follow up with you shortly.'\n"
            "2. PRESERVE 100% of customer-relevant facts: customer name, policy number, coverage status (COVERED/EXCLUDED), "
            "exact rupee/dollar amounts, deductibles, covered perils, bullet structure, and the NorthBridge Assurance closing signature.\n"
            "3. Keep the tone polite, concise, clear, and trustworthy. Do NOT invent any new coverage terms or numbers.\n"
            "4. Output ONLY the refined customer message text — no preamble or explanation."
        )
        context_hint = ""
        if customer_name or policy_number:
            context_hint = f"Customer Name: {customer_name or 'Customer'} | Policy Number: {policy_number or 'N/A'}\n\n"
        try:
            ai_refined = gemini.generate_response(
                prompt=f"{context_hint}DRAFT TO REFINE:\n{raw_answer}",
                system_instruction=system_prompt,
            )
            if ai_refined and not ai_refined.startswith("⚠️"):
                return _deterministic_trim(ai_refined)
        except Exception as exc:
            logger.warning(f"Gemini refiner unavailable, applying deterministic refiner: {exc}")

    return _deterministic_trim(raw_answer)
