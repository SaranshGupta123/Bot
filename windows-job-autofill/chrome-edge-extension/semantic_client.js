/**
 * Client-side semantic classifier & fallback inference helper.
 * Mirrors semantic_matcher.py rules for zero-latency classification and offline fallback.
 */

(function (globalScope) {
  const SENSITIVE_LABEL_RE =
    /\b(password|passcode|passphrase|pin|cvv|cvc|csc|card[\s_-]?number|credit[\s_-]?card|debit[\s_-]?card|expir(y|ation)|otp|one[\s_-]?time|verification[\s_-]?code|security[\s_-]?code|captcha|2fa|mfa|totp|secret[\s_-]?key|api[\s_-]?key|access[\s_-]?token|ssn|social[\s_-]?security|routing[\s_-]?number|bank[\s_-]?account|iban|swift)\b/i;

  const SENSITIVE_DOMAIN_RE =
    /(bank|netbanking|paypal|stripe|razorpay|paytm|phonepe|gpay|checkout|payment|accounts\.google\.com|login\.microsoftonline\.com|auth0)/i;

  const SENSITIVE_TYPES = new Set(["password", "hidden", "file", "submit", "button", "reset", "image"]);

  const STOPWORDS = new Set([
    "a", "an", "the", "your", "you", "my", "our", "please", "enter", "provide",
    "type", "select", "choose", "specify", "what", "is", "are", "do", "have",
    "for", "in", "of", "to", "with", "if", "any", "applicable", "required",
    "optional", "here", "this", "that", "tell", "us", "about", "candidate",
    "applicant", "field", "input", "answer", "write", "give", "details",
  ]);

  const CONCEPT_RULES = [
    ["first_name", ["first name", "given name", "forename", "fname"]],
    ["middle_name", ["middle name", "mname"]],
    ["last_name", ["last name", "surname", "family name", "lname"]],
    ["full_name", ["full name", "complete name", "your name", "candidate name", "applicant name", "legal name"]],
    ["email", ["email address", "e mail", "email id", "primary email", "email"]],
    ["phone", ["phone number", "mobile number", "contact number", "cell phone", "telephone", "whatsapp", "phone", "mobile"]],
    ["country_code", ["country code", "dial code", "isd code"]],
    ["linkedin_url", ["linkedin"]],
    ["github_url", ["github", "gitlab"]],
    ["portfolio_url", ["portfolio", "personal website", "website url", "website link", "website"]],
    ["city", ["current city", "city", "town"]],
    ["state", ["state", "province", "region"]],
    ["country", ["country", "nation"]],
    ["location", ["current location", "location", "where are you located", "based in"]],
    ["zip_code", ["zip code", "postal code", "pin code", "pincode", "postcode", "zip"]],
    ["full_address", ["street address", "mailing address", "residential address", "address line 1", "address"]],
    ["date_of_birth", ["date of birth", "birth date", "dob"]],
    ["gender", ["gender", "sex", "gender identity"]],
    ["current_company", ["current company", "current employer", "present organization", "company name", "employer"]],
    ["current_title", ["current job title", "current role", "current designation", "current title", "job title", "designation"]],
    ["years_experience", ["years of experience", "total experience", "work experience", "relevant experience", "experience", "yoe"]],
    ["notice_period", ["notice period", "official notice", "how soon can you join", "availability to join", "notice"]],
    ["immediate_joiner", ["immediate joiner", "join immediately", "available immediately"]],
    ["current_ctc", ["current ctc", "current salary", "present ctc", "current compensation", "current annual salary", "current package"]],
    ["expected_ctc", ["expected ctc", "expected salary", "expected annual salary", "desired salary", "salary expectation", "expected compensation", "desired pay", "annual salary"]],
    ["highest_degree", ["highest degree", "highest qualification", "education level", "degree", "qualification"]],
    ["university", ["university", "college", "institute", "institution", "school name"]],
    ["major_field", ["field of study", "major", "specialization", "branch", "discipline"]],
    ["graduation_year", ["graduation year", "year of passing", "passing year"]],
    ["cgpa_gpa", ["cgpa", "gpa", "percentage"]],
    ["skills", ["key skills", "technical skills", "tech stack", "skills"]],
    ["work_authorized", ["authorized to work", "legally authorized", "eligible to work", "right to work", "work authorization"]],
    ["sponsorship_needed", ["require sponsorship", "visa sponsorship", "need sponsorship", "sponsorship"]],
    ["willing_to_relocate", ["willing to relocate", "open to relocation", "relocate", "relocation"]],
    ["work_mode", ["work mode", "remote", "hybrid", "onsite"]],
    ["why_join", ["why do you want", "why this company", "why should we hire", "why are you interested", "good fit"]],
    ["cover_letter", ["cover letter", "cover note", "additional information", "message to hiring manager"]],
    ["summary_bio", ["professional summary", "about yourself", "tell us about yourself", "summary", "bio"]],
    ["how_did_you_hear", ["how did you hear", "where did you hear", "referral source"]],
  ];

  function normalizeText(text) {
    return String(text || "")
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .replace(/[_/\-|]+/g, " ")
      .toLowerCase()
      .replace(/\((optional|required|\*)\)/g, " ")
      .replace(/[^a-z0-9\s+.#]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function meaningfulTokens(text) {
    return normalizeText(text)
      .split(" ")
      .filter((t) => t.length > 1 && !STOPWORDS.has(t));
  }

  function isSensitiveField(meta) {
    const type = String(meta?.type || "").toLowerCase();
    if (SENSITIVE_TYPES.has(type)) return true;
    if (meta?.pageUrl && SENSITIVE_DOMAIN_RE.test(meta.pageUrl)) return true;
    const ac = String(meta?.autocomplete || "").toLowerCase();
    if (ac.includes("password") || ac.includes("cc-") || ac.includes("one-time-code")) return true;
    const combined = [meta?.label, meta?.question, meta?.name, meta?.id, meta?.placeholder, meta?.autocomplete]
      .filter(Boolean)
      .join(" ");
    if (SENSITIVE_LABEL_RE.test(combined)) return true;
    if (type === "search" || String(meta?.role || "").toLowerCase() === "searchbox") return true;
    return false;
  }

  function classifyConcept(meta) {
    const type = String(meta?.type || "").toLowerCase();
    const ac = String(meta?.autocomplete || "").toLowerCase();
    if (type === "email" || ac === "email") return "email";
    if (type === "tel" || ac === "tel") return "phone";
    if (ac === "given-name") return "first_name";
    if (ac === "family-name") return "last_name";
    if (ac === "name") return "full_name";

    const text = normalizeText(
      [meta?.label, meta?.question, meta?.ariaLabel, meta?.placeholder, meta?.name, meta?.id].filter(Boolean).join(" ")
    );
    if (!text) return null;

    for (const [concept, cues] of CONCEPT_RULES) {
      if (
        concept === "full_name" &&
        /(company|employer|university|college|school|file|first|last|middle|username)/.test(text)
      ) {
        continue;
      }
      for (const cue of cues) {
        if (text === cue || text.includes(cue)) {
          return concept;
        }
      }
    }
    return null;
  }

  function resolveFallback(meta, state) {
    if (!state || state.settings?.autoFillEnabled === false) return null;
    if (isSensitiveField(meta)) return null;

    const concepts = state.concepts || {};
    const concept = classifyConcept(meta);
    let value = concept ? concepts[concept]?.value : "";

    if (!value && concept === "first_name" && concepts.full_name?.value) {
      value = concepts.full_name.value.split(/\s+/)[0] || "";
    } else if (!value && concept === "last_name" && concepts.full_name?.value) {
      const parts = concepts.full_name.value.split(/\s+/);
      if (parts.length >= 2) value = parts[parts.length - 1];
    } else if (!value && concept === "full_name" && (concepts.first_name?.value || concepts.last_name?.value)) {
      value = `${concepts.first_name?.value || ""} ${concepts.last_name?.value || ""}`.trim();
    } else if (!value && concept === "expected_ctc" && concepts.current_ctc?.value) {
      value = concepts.current_ctc.value;
    }

    if (!value) {
      const norm = normalizeText(meta?.label || meta?.question || meta?.placeholder || meta?.name || "");
      const custom = state.customFields || {};
      if (norm && custom[norm]?.value) {
        value = custom[norm].value;
      } else if (norm) {
        const tSet = new Set(meaningfulTokens(norm));
        let bestScore = 0;
        let bestVal = "";
        for (const entry of Object.values(custom)) {
          const eTokens = new Set(entry.tokens || []);
          if (!tSet.size || !eTokens.size) continue;
          let common = 0;
          for (const t of tSet) if (eTokens.has(t)) common++;
          const union = new Set([...tSet, ...eTokens]).size;
          const jaccard = common / Math.max(1, union);
          if (jaccard > bestScore) {
            bestScore = jaccard;
            bestVal = entry.value;
          }
        }
        if (bestScore >= 0.65) value = bestVal;
      }
    }

    if (!value) return null;
    return { value, concept, confidence: 0.85, reason: "browser-fallback" };
  }

  globalScope.JobMemoryClient = {
    normalizeText,
    meaningfulTokens,
    isSensitiveField,
    classifyConcept,
    resolveFallback,
  };
})(window);
