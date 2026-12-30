import { weekStartDateLabel } from './scheduler.js';

/**
 * Validates the shape the model produced against exactly what
 * POST /api/quiz/admin requires. Returns { ok: true } or { ok: false, error }.
 *
 * weekStart is required so the subtitle's date half can be checked against
 * it directly — this is a belt-and-suspenders safety net: anthropic.js
 * already builds the date from week_start itself (the model only supplies
 * the topic), so this should never actually fail, but it guarantees that a
 * wrong or hand-typed date in the subtitle (e.g. the "5 de mayo" bug) can
 * never reach Telegram for approval.
 */
export function validateGeneratedQuiz(generated, weekStart) {
  if (!generated || typeof generated !== 'object') {
    return { ok: false, error: 'La respuesta del modelo no es un objeto' };
  }
  if (!generated.subtitle || typeof generated.subtitle !== 'string') {
    return { ok: false, error: 'Falta subtitle o no es texto' };
  }

  const expectedDatePrefix = `Semana del ${weekStartDateLabel(weekStart)} · `;
  if (!generated.subtitle.startsWith(expectedDatePrefix)) {
    return {
      ok: false,
      error: `El subtítulo "${generated.subtitle}" no coincide con la fecha de week_start (${weekStart}); se esperaba que empezara con "${expectedDatePrefix}"`,
    };
  }

  if (!Array.isArray(generated.questions) || generated.questions.length !== 3) {
    return { ok: false, error: 'Se requieren exactamente 3 preguntas' };
  }

  for (let i = 0; i < generated.questions.length; i++) {
    const q = generated.questions[i];
    const n = i + 1;
    for (const field of ['question', 'option_a', 'option_b', 'option_c', 'option_d', 'explanation']) {
      if (!q[field] || typeof q[field] !== 'string' || !q[field].trim()) {
        return { ok: false, error: `Pregunta ${n}: falta el campo "${field}"` };
      }
    }
    if (!Number.isInteger(q.correct_index) || q.correct_index < 0 || q.correct_index > 3) {
      return { ok: false, error: `Pregunta ${n}: correct_index debe ser un entero 0-3` };
    }
  }

  return { ok: true };
}

/** Converts a validated generated-quiz object into the POST /api/quiz/admin body shape. */
export function toPublishPayload(draft) {
  return {
    week_start: draft.week_start,
    subtitle: draft.subtitle,
    questions: draft.questions.map((q, i) => ({
      position: i + 1,
      question: q.question,
      option_a: q.option_a,
      option_b: q.option_b,
      option_c: q.option_c,
      option_d: q.option_d,
      correct_index: q.correct_index,
      explanation: q.explanation,
    })),
  };
}
