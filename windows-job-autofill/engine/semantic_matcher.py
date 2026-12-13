"""Semantic job form memory, classification, and related-value inference engine.

Stores learned form inputs strictly on the local machine (%LOCALAPPDATA% on Windows)
and automatically resolves both exact and semantically related job-application fields.
Never stores passwords, OTPs, payment details, CAPTCHAs, or secret tokens.
"""

from __future__ import annotations

import json
import os
import re
import threading
import time
from difflib import SequenceMatcher
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple


SENSITIVE_LABEL_PATTERNS = re.compile(
    r"\b("
    r"password|passcode|passphrase|pin\b|cvv|cvc|csc|card[\s_-]?number|"
    r"credit[\s_-]?card|debit[\s_-]?card|expir(y|ation)|otp|one[\s_-]?time|"
    r"verification[\s_-]?code|security[\s_-]?code|captcha|2fa|mfa|totp|"
    r"secret[\s_-]?key|api[\s_-]?key|access[\s_-]?token|ssn|social[\s_-]?security|"
    r"routing[\s_-]?number|bank[\s_-]?account|iban|swift|sort[\s_-]?code"
    r")\b",
    re.IGNORECASE,
)

NOISE_LABEL_PATTERNS = re.compile(
    r"\b("
    r"search|filter|query|find[\s_-]?jobs?|keyword|chat|message[\s_-]?box|"
    r"send[\s_-]?a[\s_-]?message|comment[\s_-]?box|promo[\s_-]?code|coupon"
    r")\b",
    re.IGNORECASE,
)

SENSITIVE_INPUT_TYPES = {"password", "hidden", "file", "submit", "button", "reset", "image"}

SENSITIVE_DOMAIN_PATTERNS = re.compile(
    r"(bank|netbanking|paypal|stripe|razorpay|paytm|phonepe|gpay|checkout|payment|"
    r"accounts\.google\.com|login\.microsoftonline\.com|auth0|okta\.com/login)",
    re.IGNORECASE,
)

STOPWORDS = {
    "a", "an", "the", "your", "you", "my", "our", "please", "enter", "provide",
    "type", "select", "choose", "specify", "what", "is", "are", "do", "have",
    "for", "in", "of", "to", "with", "if", "any", "applicable", "required",
    "optional", "here", "this", "that", "tell", "us", "about", "candidate",
    "applicant", "field", "input", "answer", "write", "give", "details",
}

# Canonical job concepts and their weighted matching cues (exact phrases & keywords)
CANONICAL_CONCEPTS: Dict[str, Dict[str, Any]] = {
    "full_name": {
        "phrases": ["full name", "complete name", "your name", "candidate name", "applicant name", "legal name", "name as per passport", "name as per aadhaar"],
        "keywords": ["fullname", "full name", "legalname", "your name"],
        "exact_names": ["name", "full_name", "fullname", "candidate_name", "applicant_name"],
        "is_long": False,
    },
    "first_name": {
        "phrases": ["first name", "given name", "forename", "fname"],
        "keywords": ["firstname", "first name", "givenname", "fname"],
        "exact_names": ["first_name", "firstname", "fname", "given-name", "givenname"],
        "is_long": False,
    },
    "middle_name": {
        "phrases": ["middle name", "mname"],
        "keywords": ["middlename", "middle name"],
        "exact_names": ["middle_name", "middlename", "mname"],
        "is_long": False,
    },
    "last_name": {
        "phrases": ["last name", "surname", "family name", "lname"],
        "keywords": ["lastname", "last name", "surname", "familyname", "lname"],
        "exact_names": ["last_name", "lastname", "lname", "surname", "family-name"],
        "is_long": False,
    },
    "email": {
        "phrases": ["email address", "e-mail", "email id", "primary email", "work email", "personal email", "contact email"],
        "keywords": ["email", "e-mail", "mail id"],
        "exact_names": ["email", "email_id", "emailaddress", "user_email"],
        "is_long": False,
    },
    "phone": {
        "phrases": ["phone number", "mobile number", "contact number", "cell phone", "telephone", "whatsapp number", "primary phone"],
        "keywords": ["phone", "mobile", "contact no", "cell", "telephone", "whatsapp"],
        "exact_names": ["phone", "mobile", "phone_number", "phonenumber", "tel", "contact"],
        "is_long": False,
    },
    "country_code": {
        "phrases": ["country code", "dial code", "phone code", "isd code", "calling code"],
        "keywords": ["countrycode", "dialcode", "isd", "phone code"],
        "exact_names": ["country_code", "dial_code"],
        "is_long": False,
    },
    "linkedin_url": {
        "phrases": ["linkedin url", "linkedin profile", "linkedin link", "linkedin"],
        "keywords": ["linkedin"],
        "exact_names": ["linkedin", "linkedin_url", "linkedinurl"],
        "is_long": False,
    },
    "github_url": {
        "phrases": ["github url", "github profile", "github link", "github username", "github"],
        "keywords": ["github", "git profile", "gitlab"],
        "exact_names": ["github", "github_url", "githuburl"],
        "is_long": False,
    },
    "portfolio_url": {
        "phrases": ["portfolio url", "personal website", "website link", "portfolio website", "website url", "blog url", "other website"],
        "keywords": ["portfolio", "personal site", "website", "homepage"],
        "exact_names": ["portfolio", "website", "portfolio_url", "url"],
        "is_long": False,
    },
    "location": {
        "phrases": ["current location", "location", "city and country", "where are you located", "current city / location", "residing in", "based in"],
        "keywords": ["current location", "location", "residing", "based in"],
        "exact_names": ["location", "current_location"],
        "is_long": False,
    },
    "city": {
        "phrases": ["current city", "city", "town", "home city"],
        "keywords": ["city", "town"],
        "exact_names": ["city", "current_city"],
        "is_long": False,
    },
    "state": {
        "phrases": ["state", "province", "region", "state / province"],
        "keywords": ["state", "province"],
        "exact_names": ["state", "province"],
        "is_long": False,
    },
    "country": {
        "phrases": ["country", "nation", "country of residence"],
        "keywords": ["country", "nation"],
        "exact_names": ["country"],
        "is_long": False,
    },
    "zip_code": {
        "phrases": ["zip code", "postal code", "pin code", "pincode", "postcode"],
        "keywords": ["zip", "postal", "pincode", "postcode"],
        "exact_names": ["zip", "zipcode", "postal_code", "pincode"],
        "is_long": False,
    },
    "full_address": {
        "phrases": ["street address", "mailing address", "residential address", "permanent address", "current address", "address line 1", "full address"],
        "keywords": ["street address", "residential address", "permanent address", "address line"],
        "exact_names": ["address", "street_address", "address1"],
        "is_long": False,
    },
    "date_of_birth": {
        "phrases": ["date of birth", "birth date", "dob"],
        "keywords": ["birth", "dob"],
        "exact_names": ["dob", "date_of_birth", "birthdate"],
        "is_long": False,
    },
    "gender": {
        "phrases": ["gender", "sex", "gender identity"],
        "keywords": ["gender", "pronouns"],
        "exact_names": ["gender"],
        "is_long": False,
    },
    "current_company": {
        "phrases": ["current company", "current employer", "present organization", "company name", "most recent employer", "employer name"],
        "keywords": ["current company", "employer", "organization", "recent company"],
        "exact_names": ["company", "current_company", "employer"],
        "is_long": False,
    },
    "current_title": {
        "phrases": ["current job title", "current role", "current designation", "current position", "headline", "most recent title", "job title"],
        "keywords": ["job title", "designation", "current role", "current title", "position held"],
        "exact_names": ["title", "job_title", "current_title", "designation"],
        "is_long": False,
    },
    "years_experience": {
        "phrases": ["years of experience", "total experience", "work experience", "relevant experience", "how many years", "experience in years", "overall experience"],
        "keywords": ["experience", "exp", "years worked", "tenure"],
        "exact_names": ["experience", "years_of_experience", "total_experience", "yoe"],
        "is_long": False,
    },
    "notice_period": {
        "phrases": ["notice period", "official notice period", "how soon can you join", "availability to join", "joining time", "notice duration"],
        "keywords": ["notice", "joining", "how soon", "availability"],
        "exact_names": ["notice_period", "notice", "noticeperiod"],
        "is_long": False,
    },
    "immediate_joiner": {
        "phrases": ["immediate joiner", "can you join immediately", "available immediately", "join immediately"],
        "keywords": ["immediate", "join immediately", "serving notice"],
        "exact_names": ["immediate_joiner"],
        "is_long": False,
    },
    "current_ctc": {
        "phrases": ["current ctc", "current salary", "present ctc", "current compensation", "current annual salary", "current package", "present salary"],
        "keywords": ["current ctc", "current salary", "present salary", "current comp", "current package"],
        "exact_names": ["current_ctc", "current_salary"],
        "is_long": False,
    },
    "expected_ctc": {
        "phrases": ["expected ctc", "expected salary", "expected annual salary", "desired salary", "desired annual salary", "salary expectation", "expected compensation", "expected annual compensation", "desired compensation", "target salary", "desired pay"],
        "keywords": ["expected ctc", "expected salary", "desired salary", "salary expectation", "compensation expectation", "desired pay", "ctc expectation", "annual salary", "salary", "ctc", "compensation"],
        "exact_names": ["expected_ctc", "expected_salary", "desired_salary", "salary_expectation", "salary", "ctc"],
        "is_long": False,
    },
    "hourly_rate": {
        "phrases": ["hourly rate", "expected hourly rate", "rate per hour"],
        "keywords": ["hourly", "per hour"],
        "exact_names": ["hourly_rate"],
        "is_long": False,
    },
    "highest_degree": {
        "phrases": ["highest degree", "highest qualification", "education level", "degree", "qualification"],
        "keywords": ["degree", "qualification", "education level"],
        "exact_names": ["degree", "education"],
        "is_long": False,
    },
    "university": {
        "phrases": ["university", "college", "school name", "institute", "institution", "alma mater"],
        "keywords": ["university", "college", "institute", "institution", "school"],
        "exact_names": ["university", "college", "school"],
        "is_long": False,
    },
    "major_field": {
        "phrases": ["field of study", "major", "specialization", "branch", "discipline", "stream"],
        "keywords": ["major", "field of study", "specialization", "discipline", "branch"],
        "exact_names": ["major", "field_of_study"],
        "is_long": False,
    },
    "graduation_year": {
        "phrases": ["graduation year", "year of passing", "passing year", "year of graduation", "end year"],
        "keywords": ["graduation year", "passing year", "graduated"],
        "exact_names": ["graduation_year", "passing_year"],
        "is_long": False,
    },
    "cgpa_gpa": {
        "phrases": ["cgpa", "gpa", "percentage", "grade", "marks"],
        "keywords": ["cgpa", "gpa", "percentage"],
        "exact_names": ["cgpa", "gpa"],
        "is_long": False,
    },
    "skills": {
        "phrases": ["skills", "key skills", "technical skills", "tech stack", "core competencies", "primary skills"],
        "keywords": ["skills", "technologies", "tech stack", "competencies"],
        "exact_names": ["skills", "key_skills"],
        "is_long": True,
    },
    "work_authorized": {
        "phrases": ["authorized to work", "legally authorized", "eligible to work", "right to work", "work authorization", "work permit"],
        "keywords": ["authorized", "legally authorized", "eligible to work", "right to work"],
        "exact_names": ["work_authorized", "work_authorization"],
        "is_long": False,
    },
    "sponsorship_needed": {
        "phrases": ["require sponsorship", "visa sponsorship", "need sponsorship", "require immigration sponsorship", "will you now or in the future require sponsorship"],
        "keywords": ["sponsorship", "visa sponsor", "h1b"],
        "exact_names": ["sponsorship", "visa_sponsorship"],
        "is_long": False,
    },
    "willing_to_relocate": {
        "phrases": ["willing to relocate", "open to relocation", "relocate", "relocation"],
        "keywords": ["relocate", "relocation"],
        "exact_names": ["relocate", "willing_to_relocate"],
        "is_long": False,
    },
    "work_mode": {
        "phrases": ["work mode", "preferred work mode", "remote or onsite", "hybrid", "working arrangement"],
        "keywords": ["work mode", "remote", "hybrid", "onsite", "on-site"],
        "exact_names": ["work_mode"],
        "is_long": False,
    },
    "why_join": {
        "phrases": ["why do you want to work", "why this company", "why should we hire you", "why are you interested", "motivation to join", "why are you a good fit"],
        "keywords": ["why do you want", "why are you interested", "why hire", "good fit", "why this role", "why join"],
        "exact_names": ["why_join", "why_company"],
        "is_long": True,
    },
    "cover_letter": {
        "phrases": ["cover letter", "cover note", "additional information", "anything else you would like us to know", "message to hiring manager"],
        "keywords": ["cover letter", "cover note", "hiring manager", "additional info"],
        "exact_names": ["cover_letter", "coverletter"],
        "is_long": True,
    },
    "summary_bio": {
        "phrases": ["professional summary", "about yourself", "tell us about yourself", "bio", "career summary", "profile summary", "summary"],
        "keywords": ["summary", "about yourself", "bio", "describe yourself"],
        "exact_names": ["summary", "bio", "about"],
        "is_long": True,
    },
    "how_did_you_hear": {
        "phrases": ["how did you hear about", "where did you hear about", "referral source", "source"],
        "keywords": ["hear about", "referral source", "how did you find"],
        "exact_names": ["source", "how_did_you_hear"],
        "is_long": False,
    },
    "referred_by": {
        "phrases": ["referred by", "referrer name", "employee referral"],
        "keywords": ["referred by", "referrer"],
        "exact_names": ["referred_by", "referrer"],
        "is_long": False,
    },
    "veteran_status": {
        "phrases": ["veteran status", "protected veteran"],
        "keywords": ["veteran"],
        "exact_names": ["veteran_status"],
        "is_long": False,
    },
    "disability_status": {
        "phrases": ["disability status", "do you have a disability"],
        "keywords": ["disability"],
        "exact_names": ["disability_status"],
        "is_long": False,
    },
    "background_check_consent": {
        "phrases": ["background check", "background verification"],
        "keywords": ["background check", "background verification"],
        "exact_names": ["background_check"],
        "is_long": False,
    },
}


def get_default_data_dir() -> Path:
    """Resolve platform-appropriate local data folder (%LOCALAPPDATA% on Windows)."""
    if os.name == "nt":
        base = os.environ.get("LOCALAPPDATA") or os.environ.get("APPDATA") or str(Path.home())
        return Path(base) / "JobMemoryAutoFill"
    xdg = os.environ.get("XDG_DATA_HOME") or str(Path.home() / ".local" / "share")
    return Path(xdg) / "JobMemoryAutoFill"


def normalize_text(text: str) -> str:
    """Normalize any label, attribute name, or question into clean lowercase words."""
    if not text:
        return ""
    # Split camelCase / PascalCase / snake_case / kebab-case before lowercasing
    s = re.sub(r"([a-z0-9])([A-Z])", r"\1 \2", str(text))
    s = re.sub(r"[_/\-|]+", " ", s)
    s = s.lower()
    s = re.sub(r"\((optional|required|\*)\)", " ", s)
    s = re.sub(r"[^a-z0-9\s+.#]", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def meaningful_tokens(text: str) -> List[str]:
    norm = normalize_text(text)
    return [tok for tok in norm.split() if tok not in STOPWORDS and len(tok) > 1]


def is_sensitive_or_noise_field(meta: Dict[str, Any]) -> Tuple[bool, str]:
    """Return (blocked, reason) if a field must never be learned or auto-filled."""
    input_type = str(meta.get("type") or "").lower().strip()
    if input_type in SENSITIVE_INPUT_TYPES:
        return True, f"blocked input type '{input_type}'"

    if meta.get("isPassword"):
        return True, "password control"

    page_url = str(meta.get("pageUrl") or "")
    if page_url and SENSITIVE_DOMAIN_PATTERNS.search(page_url):
        return True, "banking/auth domain excluded"

    combined = " ".join(
        str(meta.get(k) or "")
        for k in ("label", "name", "id", "placeholder", "autocomplete", "question")
    )
    if SENSITIVE_LABEL_PATTERNS.search(combined):
        return True, "sensitive credential/payment field"

    autocomplete = str(meta.get("autocomplete") or "").lower()
    if any(k in autocomplete for k in ("password", "cc-", "one-time-code")):
        return True, f"sensitive autocomplete '{autocomplete}'"

    if NOISE_LABEL_PATTERNS.search(combined) and input_type == "search":
        return True, "search box ignored"
    if str(meta.get("role") or "").lower() in {"searchbox", "textbox_chat"}:
        return True, "search/chat box ignored"

    return False, ""


def build_label_context(meta: Dict[str, Any]) -> str:
    """Combine human-readable label hints in priority order."""
    parts = [
        meta.get("label"),
        meta.get("question"),
        meta.get("ariaLabel"),
        meta.get("placeholder"),
        meta.get("name"),
        meta.get("id"),
        meta.get("automationId"),
    ]
    cleaned: List[str] = []
    seen = set()
    for p in parts:
        norm = normalize_text(str(p or ""))
        if norm and norm not in seen:
            seen.add(norm)
            cleaned.append(norm)
    return " | ".join(cleaned)


def classify_field_concept(meta: Dict[str, Any]) -> Tuple[Optional[str], float, str]:
    """Classify an arbitrary form field into a canonical job concept with confidence."""
    input_type = str(meta.get("type") or "").lower().strip()
    autocomplete = str(meta.get("autocomplete") or "").lower().strip()

    # Fast deterministic hints from standard HTML attributes
    if input_type == "email" or autocomplete == "email":
        return "email", 0.99, "html email hint"
    if input_type == "tel" or autocomplete in {"tel", "tel-national"}:
        return "phone", 0.95, "html tel hint"
    if autocomplete in {"given-name"}:
        return "first_name", 0.98, "autocomplete given-name"
    if autocomplete in {"family-name"}:
        return "last_name", 0.98, "autocomplete family-name"
    if autocomplete in {"name"}:
        return "full_name", 0.96, "autocomplete name"
    if autocomplete in {"street-address", "address-line1"}:
        return "full_address", 0.95, "autocomplete street-address"
    if autocomplete in {"address-level2"}:
        return "city", 0.95, "autocomplete city"
    if autocomplete in {"address-level1"}:
        return "state", 0.95, "autocomplete state"
    if autocomplete in {"country", "country-name"}:
        return "country", 0.95, "autocomplete country"
    if autocomplete in {"postal-code"}:
        return "zip_code", 0.95, "autocomplete postal-code"
    if autocomplete in {"organization"}:
        return "current_company", 0.92, "autocomplete organization"
    if autocomplete in {"organization-title"}:
        return "current_title", 0.92, "autocomplete organization-title"

    primary_label = normalize_text(
        str(meta.get("label") or meta.get("question") or meta.get("ariaLabel") or meta.get("placeholder") or "")
    )
    attr_label = normalize_text(
        f"{meta.get('name') or ''} {meta.get('id') or ''} {meta.get('automationId') or ''}"
    )
    combined = f"{primary_label} {attr_label}".strip()
    if not combined:
        return None, 0.0, "empty metadata"

    best_concept: Optional[str] = None
    best_score = 0.0
    best_reason = ""

    raw_name_token = normalize_text(str(meta.get("name") or meta.get("id") or "")).replace(" ", "_")

    for concept, spec in CANONICAL_CONCEPTS.items():
        score = 0.0
        reason = ""

        # Guard: avoid treating 'company name' or 'university name' as 'full_name'
        if concept == "full_name" and any(
            bad in combined for bad in ("company", "employer", "university", "college", "school", "file", "project", "referrer", "first", "last", "middle", "user name", "username")
        ):
            continue

        if raw_name_token in spec["exact_names"]:
            score = max(score, 0.94)
            reason = f"exact attr '{raw_name_token}'"

        for phrase in spec["phrases"]:
            if primary_label == phrase:
                score = max(score, 0.98)
                reason = f"exact phrase '{phrase}'"
                break
            if re.search(rf"\b{re.escape(phrase)}\b", combined):
                w = 0.90 if phrase in primary_label else 0.82
                if w > score:
                    score = w
                    reason = f"phrase '{phrase}'"

        if score < 0.85:
            for kw in spec["keywords"]:
                if re.search(rf"\b{re.escape(kw)}\b", combined):
                    w = 0.78 if kw in primary_label else 0.68
                    if w > score:
                        score = w
                        reason = f"keyword '{kw}'"

        # Disambiguate years_experience vs date/salary
        if concept == "years_experience" and any(w in combined for w in ("salary", "ctc", "notice", "birth", "graduation", "passing")):
            score *= 0.4
        if concept == "current_ctc" and "expected" in combined:
            score *= 0.3
        if concept == "expected_ctc" and "current" in combined and "expected" not in combined:
            score *= 0.3
        if concept == "city" and any(w in combined for w in ("university", "company")):
            score *= 0.6

        if score > best_score:
            best_score = score
            best_concept = concept
            best_reason = reason

    if best_score >= 0.65:
        return best_concept, round(best_score, 3), best_reason
    return None, 0.0, "custom/unclassified"


def _extract_first_number(val: str) -> Optional[float]:
    m = re.search(r"(\d+(?:\.\d+)?)", str(val or "").replace(",", ""))
    if not m:
        return None
    try:
        return float(m.group(1))
    except ValueError:
        return None


def _parse_bool_meaning(val: str) -> Optional[bool]:
    v = normalize_text(val)
    if v in {"yes", "true", "y", "1", "authorized", "eligible", "willing", "immediate", "open"}:
        return True
    if v in {"no", "false", "n", "0", "not authorized", "not willing"}:
        return False
    if v.startswith("yes"):
        return True
    if v.startswith("no "):
        return False
    return None


class SemanticJobMemory:
    """Thread-safe local JSON store with semantic learning & related field inference."""

    def __init__(self, data_dir: Optional[Path] = None):
        self.data_dir = Path(data_dir) if data_dir else get_default_data_dir()
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.db_path = self.data_dir / "learned_memory.json"
        self._lock = threading.RLock()
        self.state = self._load()

    def _default_state(self) -> Dict[str, Any]:
        return {
            "version": 1,
            "settings": {
                "autoFillEnabled": True,
                "autoLearnEnabled": True,
                "fillDesktopWindows": True,
                "excludedDomains": [],
            },
            "concepts": {},      # canonical concept -> { value, updatedAt, count, sources: [...] }
            "customFields": {},  # normalized label key -> { label, tokens, value, type, updatedAt, count, domains: [...] }
            "recentEvents": [],  # audit trail of recent learns/fills (values truncated for display)
        }

    def _load(self) -> Dict[str, Any]:
        if not self.db_path.exists():
            return self._default_state()
        try:
            data = json.loads(self.db_path.read_text(encoding="utf-8"))
            base = self._default_state()
            base.update({k: v for k, v in data.items() if k in base})
            return base
        except Exception:
            return self._default_state()

    def _save(self) -> None:
        tmp = self.db_path.with_suffix(".tmp")
        tmp.write_text(json.dumps(self.state, indent=2, ensure_ascii=False), encoding="utf-8")
        tmp.replace(self.db_path)

    def get_snapshot(self) -> Dict[str, Any]:
        with self._lock:
            return json.loads(json.dumps(self.state))

    def update_settings(self, patch: Dict[str, Any]) -> Dict[str, Any]:
        with self._lock:
            for k in ("autoFillEnabled", "autoLearnEnabled", "fillDesktopWindows", "excludedDomains"):
                if k in patch:
                    self.state["settings"][k] = patch[k]
            self._save()
            return dict(self.state["settings"])

    def is_domain_excluded(self, page_url: str) -> bool:
        if not page_url:
            return False
        if SENSITIVE_DOMAIN_PATTERNS.search(page_url):
            return True
        url_lower = page_url.lower()
        for dom in self.state["settings"].get("excludedDomains", []):
            d = str(dom).strip().lower()
            if d and d in url_lower:
                return True
        return False

    def _record_event(self, kind: str, label: str, concept: Optional[str], value: str, source: str) -> None:
        events = self.state.setdefault("recentEvents", [])
        preview = value if len(value) <= 60 else value[:57] + "..."
        events.insert(0, {
            "kind": kind,
            "label": label[:80],
            "concept": concept or "custom",
            "preview": preview,
            "source": source[:60],
            "at": int(time.time()),
        })
        self.state["recentEvents"] = events[:40]

    def set_concept(self, concept: str, value: str, source: str = "manual") -> None:
        val = str(value).strip()
        if not val or concept not in CANONICAL_CONCEPTS:
            return
        with self._lock:
            prev = self.state["concepts"].get(concept, {})
            sources = list(prev.get("sources", []))
            if source and source not in sources:
                sources = (sources + [source])[-6:]
            self.state["concepts"][concept] = {
                "value": val,
                "updatedAt": int(time.time()),
                "count": int(prev.get("count", 0)) + 1,
                "sources": sources,
            }
            self._derive_companion_concepts(concept, val, source)
            self._save()

    def _derive_companion_concepts(self, concept: str, val: str, source: str) -> None:
        """Automatically populate closely related canonical facts inside the lock."""
        concepts = self.state["concepts"]
        now = int(time.time())

        def put_if_missing(target: str, derived_val: str) -> None:
            dv = derived_val.strip()
            if not dv or target in concepts:
                return
            concepts[target] = {
                "value": dv,
                "updatedAt": now,
                "count": 1,
                "sources": [f"derived:{concept}"],
            }

        if concept == "full_name":
            parts = [p for p in re.split(r"\s+", val.strip()) if p]
            if len(parts) == 2:
                put_if_missing("first_name", parts[0])
                put_if_missing("last_name", parts[1])
            elif len(parts) >= 3:
                put_if_missing("first_name", parts[0])
                put_if_missing("middle_name", " ".join(parts[1:-1]))
                put_if_missing("last_name", parts[-1])

        elif concept in ("first_name", "last_name"):
            fn = concepts.get("first_name", {}).get("value", "")
            mn = concepts.get("middle_name", {}).get("value", "")
            ln = concepts.get("last_name", {}).get("value", "")
            if fn and ln:
                full = " ".join(x for x in (fn, mn, ln) if x)
                put_if_missing("full_name", full)

        elif concept == "location" and "," in val:
            segs = [s.strip() for s in val.split(",") if s.strip()]
            if len(segs) == 2:
                put_if_missing("city", segs[0])
                put_if_missing("country", segs[1])
            elif len(segs) >= 3:
                put_if_missing("city", segs[0])
                put_if_missing("state", segs[1])
                put_if_missing("country", segs[-1])

        elif concept in ("city", "state", "country"):
            c = concepts.get("city", {}).get("value", "")
            s = concepts.get("state", {}).get("value", "")
            co = concepts.get("country", {}).get("value", "")
            joined = ", ".join(x for x in (c, s, co) if x)
            if c and (s or co):
                put_if_missing("location", joined)

        elif concept == "phone":
            m = re.match(r"^\s*(\+\d{1,3})[\s\-]*(\d{6,14})\s*$", val)
            if m:
                put_if_missing("country_code", m.group(1))

    def learn(self, observation: Dict[str, Any]) -> Dict[str, Any]:
        """Learn a field value typed by the user if safe and meaningful."""
        if not self.state["settings"].get("autoLearnEnabled", True):
            return {"learned": False, "reason": "auto-learn paused"}

        blocked, reason = is_sensitive_or_noise_field(observation)
        if blocked:
            return {"learned": False, "reason": reason}

        page_url = str(observation.get("pageUrl") or "")
        if self.is_domain_excluded(page_url):
            return {"learned": False, "reason": "domain excluded"}

        raw_val = str(observation.get("value") or "").strip()
        if not raw_val or len(raw_val) > 4000:
            return {"learned": False, "reason": "empty or oversized value"}

        # Ignore single-character accidental keypresses unless numeric (e.g. '0' or '4' years exp)
        if len(raw_val) == 1 and not raw_val.isdigit():
            return {"learned": False, "reason": "too short"}

        label_display = str(
            observation.get("label")
            or observation.get("question")
            or observation.get("ariaLabel")
            or observation.get("placeholder")
            or observation.get("name")
            or observation.get("id")
            or ""
        ).strip()

        if not label_display:
            return {"learned": False, "reason": "no field label"}

        source = str(observation.get("domain") or observation.get("appName") or page_url or "local").strip()
        concept, conf, cls_reason = classify_field_concept(observation)

        with self._lock:
            if concept and conf >= 0.65:
                self.set_concept(concept, raw_val, source=source)
                self._record_event("learn", label_display, concept, raw_val, source)
                return {
                    "learned": True,
                    "concept": concept,
                    "confidence": conf,
                    "reason": cls_reason,
                }

            # Store as custom job/form Q&A field keyed by normalized label
            norm_key = normalize_text(label_display)
            if not norm_key or len(norm_key) < 2:
                return {"learned": False, "reason": "unusable label"}

            prev = self.state["customFields"].get(norm_key, {})
            domains = list(prev.get("domains", []))
            if source and source not in domains:
                domains = (domains + [source])[-6:]
            self.state["customFields"][norm_key] = {
                "label": label_display[:180],
                "tokens": meaningful_tokens(label_display),
                "value": raw_val,
                "type": str(observation.get("type") or "text"),
                "updatedAt": int(time.time()),
                "count": int(prev.get("count", 0)) + 1,
                "domains": domains,
            }
            self._record_event("learn", label_display, None, raw_val, source)
            self._save()
            return {
                "learned": True,
                "concept": None,
                "customKey": norm_key,
                "confidence": 0.9,
                "reason": "stored custom field",
            }

    def _adapt_value_for_target(
        self,
        concept: Optional[str],
        stored_val: str,
        target_meta: Dict[str, Any],
    ) -> Tuple[str, Optional[int], str]:
        """Adapt a stored value into the exact format expected by the target input/select."""
        input_type = str(target_meta.get("type") or "").lower().strip()
        tag_name = str(target_meta.get("tagName") or "").lower().strip()
        label_norm = normalize_text(
            f"{target_meta.get('label') or ''} {target_meta.get('placeholder') or ''} {target_meta.get('name') or ''}"
        )
        options = target_meta.get("options") or []

        adapted = stored_val

        # Numeric adaptation for years_experience, ctc, notice_period
        if concept == "years_experience":
            num = _extract_first_number(stored_val)
            if input_type == "number" and num is not None:
                adapted = str(int(num) if num.is_integer() else num)
            elif "month" in label_norm and num is not None and "month" not in stored_val.lower():
                adapted = str(int(round(num * 12)))

        elif concept in ("current_ctc", "expected_ctc"):
            num = _extract_first_number(stored_val)
            if num is not None:
                is_lpa_stored = "lpa" in stored_val.lower() or "lac" in stored_val.lower() or "lakh" in stored_val.lower() or num < 200
                wants_lpa = any(w in label_norm for w in ("lpa", "lakh", "lac"))
                wants_annual_num = input_type == "number" and not wants_lpa
                if wants_annual_num and is_lpa_stored:
                    adapted = str(int(round(num * 100000)))
                elif wants_lpa and not is_lpa_stored and num >= 100000:
                    lpa = round(num / 100000, 2)
                    adapted = str(int(lpa) if lpa.is_integer() else lpa)
                elif input_type == "number":
                    adapted = str(int(num) if num.is_integer() else num)

        elif concept == "notice_period":
            num = _extract_first_number(stored_val)
            if num is not None:
                days = num * 30 if "month" in stored_val.lower() else num
                if input_type == "number" or "days" in label_norm:
                    adapted = str(int(round(days)))
                elif "week" in label_norm:
                    adapted = str(max(1, int(round(days / 7))))

        elif concept == "phone":
            digits = re.sub(r"\D", "", stored_val)
            if "without country" in label_norm or ("10" in label_norm and len(digits) > 10):
                adapted = digits[-10:]
            elif input_type == "number" and digits:
                adapted = digits[-10:] if len(digits) > 10 else digits

        # Option matching for <select> / ComboBox / radio groups
        if options and isinstance(options, list):
            opt_idx, opt_text = self._match_best_option(concept, adapted, options)
            if opt_idx is not None:
                return opt_text, opt_idx, f"matched option '{opt_text}'"
            if tag_name == "select":
                return "", None, "no matching select option"

        return adapted, None, "direct/derived adaptation"

    def _match_best_option(
        self,
        concept: Optional[str],
        val: str,
        options: List[str],
    ) -> Tuple[Optional[int], str]:
        val_norm = normalize_text(val)
        val_num = _extract_first_number(val)
        bool_meaning = _parse_bool_meaning(val)

        best_idx: Optional[int] = None
        best_score = 0.0

        for idx, opt in enumerate(options):
            opt_str = str(opt or "").strip()
            opt_norm = normalize_text(opt_str)
            if not opt_norm or opt_norm in {"select", "choose", "please select", "none", "select one", "--"}:
                continue

            score = 0.0
            if opt_norm == val_norm:
                score = 1.0
            elif val_norm and (val_norm in opt_norm or opt_norm in val_norm):
                score = 0.88

            # Boolean Yes/No option matching
            if bool_meaning is not None:
                opt_bool = _parse_bool_meaning(opt_str)
                if opt_bool is not None and opt_bool == bool_meaning:
                    score = max(score, 0.95)

            # Numeric range bracket matching e.g. val=4 matches "3-5 years" or "3 to 5"
            is_numeric_concept = val_num is not None and concept in ("years_experience", "notice_period", "current_ctc", "expected_ctc")
            if is_numeric_concept:
                range_m = re.search(r"(\d+(?:\.\d+)?)\s*(?:-|to|–|—)\s*(\d+(?:\.\d+)?)", opt_str.lower())
                if range_m:
                    lo, hi = float(range_m.group(1)), float(range_m.group(2))
                    if lo <= val_num <= hi:
                        score = max(score, 0.94)
                plus_m = re.search(r"(\d+(?:\.\d+)?)\s*\+", opt_str)
                if plus_m and val_num >= float(plus_m.group(1)):
                    score = max(score, 0.85)
                opt_num = _extract_first_number(opt_str)
                if opt_num is not None and opt_num == val_num and not range_m:
                    score = max(score, 0.93)

            # Notice period month <-> 30 days equivalence
            if concept == "notice_period" and val_num is not None:
                if "30" in val_norm and ("1 month" in opt_norm or "30 day" in opt_norm):
                    score = max(score, 0.94)
                if "60" in val_norm and ("2 month" in opt_norm or "60 day" in opt_norm):
                    score = max(score, 0.94)
                if ("immediate" in val_norm or val_num == 0) and ("immediate" in opt_norm or "0" in opt_norm):
                    score = max(score, 0.95)

            if score < 0.7 and not is_numeric_concept:
                ratio = SequenceMatcher(None, val_norm, opt_norm).ratio()
                if ratio >= 0.72:
                    score = max(score, ratio)

            if score > best_score:
                best_score = score
                best_idx = idx

        if best_idx is not None and best_score >= 0.72:
            return best_idx, str(options[best_idx]).strip()
        return None, ""

    def resolve_field(self, target_meta: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        """Resolve an empty field to a learned exact or related value."""
        if not self.state["settings"].get("autoFillEnabled", True):
            return None

        blocked, _ = is_sensitive_or_noise_field(target_meta)
        if blocked:
            return None

        page_url = str(target_meta.get("pageUrl") or "")
        if self.is_domain_excluded(page_url):
            return None

        with self._lock:
            concepts = self.state["concepts"]
            concept, conf, cls_reason = classify_field_concept(target_meta)

            # 1. Exact or derived canonical concept match
            if concept and conf >= 0.65:
                stored_val = self._get_concept_or_related(concept)
                if stored_val:
                    adapted, opt_idx, adapt_reason = self._adapt_value_for_target(concept, stored_val, target_meta)
                    if adapted:
                        return {
                            "value": adapted,
                            "optionIndex": opt_idx,
                            "concept": concept,
                            "confidence": conf,
                            "reason": f"{cls_reason}; {adapt_reason}",
                        }

            # 2. Custom / unseen question fuzzy semantic similarity match
            target_label = str(
                target_meta.get("label")
                or target_meta.get("question")
                or target_meta.get("ariaLabel")
                or target_meta.get("placeholder")
                or target_meta.get("name")
                or ""
            ).strip()
            target_norm = normalize_text(target_label)
            target_tokens = set(meaningful_tokens(target_label))
            if not target_norm:
                return None

            # Exact custom key hit
            custom = self.state["customFields"]
            if target_norm in custom:
                stored_val = custom[target_norm]["value"]
                adapted, opt_idx, adapt_reason = self._adapt_value_for_target(None, stored_val, target_meta)
                if adapted:
                    return {
                        "value": adapted,
                        "optionIndex": opt_idx,
                        "concept": None,
                        "confidence": 0.95,
                        "reason": f"exact custom match ({adapt_reason})",
                    }

            # Fuzzy token Jaccard + SequenceMatcher over learned custom fields
            best_custom = None
            best_sim = 0.0
            for norm_key, entry in custom.items():
                entry_tokens = set(entry.get("tokens") or [])
                jaccard = (
                    len(target_tokens & entry_tokens) / max(1, len(target_tokens | entry_tokens))
                    if target_tokens and entry_tokens
                    else 0.0
                )
                seq = SequenceMatcher(None, target_norm, norm_key).ratio()
                sim = max(seq, 0.55 * jaccard + 0.45 * seq)
                if sim > best_sim:
                    best_sim = sim
                    best_custom = entry

            if best_custom and best_sim >= 0.72:
                adapted, opt_idx, adapt_reason = self._adapt_value_for_target(None, best_custom["value"], target_meta)
                if adapted:
                    return {
                        "value": adapted,
                        "optionIndex": opt_idx,
                        "concept": None,
                        "confidence": round(best_sim, 3),
                        "reason": f"related learned question '{best_custom['label'][:40]}' ({best_sim:.2f})",
                    }

            return None

    def _get_concept_or_related(self, concept: str) -> str:
        concepts = self.state["concepts"]
        if concept in concepts and concepts[concept].get("value"):
            return str(concepts[concept]["value"])

        # Cross-concept related fallbacks
        if concept == "first_name" and "full_name" in concepts:
            parts = concepts["full_name"]["value"].split()
            if parts:
                return parts[0]
        if concept == "last_name" and "full_name" in concepts:
            parts = concepts["full_name"]["value"].split()
            if len(parts) >= 2:
                return parts[-1]
        if concept == "full_name":
            fn = concepts.get("first_name", {}).get("value", "")
            ln = concepts.get("last_name", {}).get("value", "")
            if fn or ln:
                return f"{fn} {ln}".strip()
        if concept == "immediate_joiner" and "notice_period" in concepts:
            num = _extract_first_number(concepts["notice_period"]["value"])
            if num is not None:
                return "Yes" if num <= 15 else "No"
        if concept == "notice_period" and "immediate_joiner" in concepts:
            b = _parse_bool_meaning(concepts["immediate_joiner"]["value"])
            if b is True:
                return "Immediate (0 days)"
        if concept == "location":
            c = concepts.get("city", {}).get("value", "")
            s = concepts.get("state", {}).get("value", "")
            co = concepts.get("country", {}).get("value", "")
            return ", ".join(x for x in (c, s, co) if x)
        if concept == "expected_ctc" and "current_ctc" in concepts:
            return str(concepts["current_ctc"]["value"])
        if concept == "summary_bio" and "cover_letter" in concepts:
            return str(concepts["cover_letter"]["value"])
        if concept == "cover_letter" and "summary_bio" in concepts:
            return str(concepts["summary_bio"]["value"])
        return ""

    def import_resume_text(self, text: str) -> Dict[str, Any]:
        """Extract key job profile details from pasted resume text automatically."""
        if not text or not text.strip():
            return {"imported": 0}
        extracted: Dict[str, str] = {}

        email_m = re.search(r"[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}", text)
        if email_m:
            extracted["email"] = email_m.group(0)

        phone_m = re.search(r"(?:\+?\d{1,3}[\s\-]?)?(?:\(?\d{3,5}\)?[\s\-]?)?\d{3,5}[\s\-]?\d{4,5}", text)
        if phone_m and len(re.sub(r"\D", "", phone_m.group(0))) >= 10:
            extracted["phone"] = phone_m.group(0).strip()

        li_m = re.search(r"https?://(?:www\.)?linkedin\.com/in/[a-zA-Z0-9\-_%]+/?", text, re.I)
        if li_m:
            extracted["linkedin_url"] = li_m.group(0)

        gh_m = re.search(r"https?://(?:www\.)?github\.com/[a-zA-Z0-9\-_]+/?", text, re.I)
        if gh_m:
            extracted["github_url"] = gh_m.group(0)

        exp_m = re.search(r"(\d+(?:\.\d+)?)\+?\s+years?\s+(?:of\s+)?experience", text, re.I)
        if exp_m:
            extracted["years_experience"] = exp_m.group(1)

        # First non-empty short line with 2-4 title words is usually candidate name
        for line in text.splitlines()[:8]:
            clean = line.strip()
            if clean and not any(c in clean for c in ("@", "http", "|", "•")) and 2 <= len(clean.split()) <= 4 and len(clean) <= 45:
                extracted["full_name"] = clean
                break

        with self._lock:
            for k, v in extracted.items():
                self.set_concept(k, v, source="resume-import")
        return {"imported": len(extracted), "fields": extracted}

    def delete_entry(self, kind: str, key: str) -> bool:
        with self._lock:
            if kind == "concept" and key in self.state["concepts"]:
                del self.state["concepts"][key]
                self._save()
                return True
            if kind == "custom" and key in self.state["customFields"]:
                del self.state["customFields"][key]
                self._save()
                return True
            return False
