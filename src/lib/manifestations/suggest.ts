/**
 * Turns a free-form note into a present-tense affirmation (spec §23's
 * "Turn into manifestation"). Deliberately simple pattern-matching rather
 * than an AI call — this only *suggests* text pre-filled into the create
 * form; the user still has to review and press Save, so a good-enough
 * rewrite plus an editable textarea beats a slower round trip for the
 * same "requires confirmation" guarantee spec §23/§24 asks for.
 */
export function suggestManifestation(noteContent: string): string {
  let text = noteContent.trim().replace(/\s+/g, " ");
  if (!text) return "";

  // Only rewrite the first sentence — a note can ramble, a manifestation shouldn't.
  const firstSentence = text.split(/(?<=[.!?])\s/)[0] ?? text;
  text = firstSentence.replace(/[.!?]+$/, "").trim();

  const patterns: [RegExp, string][] = [
    [/^i want to become (?:more )?(.+)$/i, "I am becoming $1"],
    [/^i want to be (?:more )?(.+)$/i, "I am becoming more $1"],
    [/^i wish i (?:could|was|were) (.+)$/i, "I am becoming $1"],
    [/^i need to (?:be|become) (?:more )?(.+)$/i, "I am becoming more $1"],
    [/^i need to (.+)$/i, "I am learning to $1"],
    [/^i want to (.+)$/i, "I am becoming someone who $1s"],
    [/^i should (.+)$/i, "I am choosing to $1"],
    [/^i'm trying to (.+)$/i, "I am becoming more $1"],
  ];

  for (const [pattern, replacement] of patterns) {
    if (pattern.test(text)) {
      text = text.replace(pattern, replacement);
      break;
    }
  }

  if (!/^i\s/i.test(text)) {
    text = `I am becoming someone who ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
  }

  text = `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
  return text.length > 300 ? `${text.slice(0, 297)}...` : text;
}

/**
 * Fallback for the AI coach's "give me a manifestation about X" flow when
 * X is a bare topic/noun ("discipline", "confidence") rather than a
 * first-person sentence — suggestManifestation()'s "I am becoming someone
 * who {verb phrase}" template only reads naturally for a verb phrase, not
 * a noun, so that case is handled separately here.
 */
export function manifestationFromTopic(topic: string): string {
  const clean = topic.trim().replace(/[.!?]+$/, "");
  if (!clean) return "I am exactly where I need to be right now.";
  const text = `I am building ${clean}, one small choice at a time.`;
  return text.length > 300 ? `${text.slice(0, 297)}...` : text;
}
