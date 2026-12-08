import {
  EXISTING_PARTICIPANT_TOKEN,
  existingParticipante,
} from '@/mocks/handlers/participants.handlers';
import { useParticipantStore } from '@/store/participant.store';

/** Deja el teléfono registrado con el contacto existente de los mocks (María López). */
export function registerPhone(token: string = EXISTING_PARTICIPANT_TOKEN): void {
  useParticipantStore.getState().setRegistration({ token, participante: existingParticipante });
}
