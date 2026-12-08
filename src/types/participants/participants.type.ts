import type { z } from 'zod';

import type {
  participanteMeDataSchema,
  participanteSchema,
  registroBodySchema,
  registroDataSchema,
  registroFormSchema,
} from '@/schemas/participants/participants.schema';

/** Body de POST /api/participantes/registro (ya normalizado: nombre recortado, identidad con guiones). */
export type RegistroBody = z.infer<typeof registroBodySchema>;
/** Valores del formulario de registro, tal como se escriben. */
export type RegistroFormValues = z.input<typeof registroFormSchema>;
export type Participante = z.infer<typeof participanteSchema>;
export type RegistroData = z.infer<typeof registroDataSchema>;
export type ParticipanteMeData = z.infer<typeof participanteMeDataSchema>;
