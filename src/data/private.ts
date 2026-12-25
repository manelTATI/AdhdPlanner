// Medication stays on this device: it is taken out of everything before Mochi's AI sees it, and Mochi never
// answers about doses or timing. Pure functions with no app imports (tested in scripts/test-plan-rules.ts).

const simple = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u0655]/g, '');

const WORDS =
  /💊|\b(meds|medications?|medicaments?|medicated|pills?|pilules?|comprimes?|gelules?|ordonnances?|prescriptions?|prescribed|doses?|dosages?|posologie|ritaline?|concerta|quasym|medikinet|adderall|vyvanse|elvanse|strattera|intuniv|methylphenidate?|lisdexamfetamine|dexamfetamine|amphetamines?|atomoxetine|guanfacine|bupropion|wellbutrin|sertraline|zoloft|prozac|fluoxetine|lexapro|escitalopram|xanax|melatonine?|ibuprofene?|paracetamol|doliprane|antidepress\w*|antidepresseurs?|antibioti\w*|insulin\w*)\b|\b\d+(?:[.,]\d+)?\s?m(?:g|cg)\b|دواء|ادوية|الدواء|حبوب|جرعة|ريتالين|كونسيرتا/;
// "Medicine" is also something you study.
const MEDICINE = /\bmedicines?\b/;
const STUDIED = /\b(exam|class|course|lecture|chapter|homework|school|faculty|revise|study|test|quiz)/;

export function isMedication(text: string): boolean {
  const t = simple(text);
  return WORDS.test(t) || (MEDICINE.test(t) && !STUDIED.test(t));
}

/** The text without the parts about medication. */
export function withoutMedication(text: string): { text: string; removed: boolean } {
  if (!isMedication(text)) return { text, removed: false };
  const parts = text.split(/([.!?;,\n،؛]+(?!\d)|\s+(?:and|but|then|et|mais|puis)\s+|\s+و\s*)/i);
  let out = '';
  for (let i = 0; i < parts.length; i += 2) {
    if (isMedication(parts[i])) continue;
    out += (out ? (parts[i - 1] ?? '') : '') + parts[i];
  }
  return { text: out.trim(), removed: true };
}
