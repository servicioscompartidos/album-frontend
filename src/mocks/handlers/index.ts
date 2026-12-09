import { authHandlers } from '@/mocks/handlers/auth.handlers';
import { contactsHandlers } from '@/mocks/handlers/contacts.handlers';
import { eventsHandlers } from '@/mocks/handlers/events.handlers';
import { healthHandlers } from '@/mocks/handlers/health.handlers';
import { participantsHandlers } from '@/mocks/handlers/participants.handlers';

export const handlers = [
  ...healthHandlers,
  ...authHandlers,
  ...participantsHandlers,
  ...contactsHandlers,
  ...eventsHandlers,
];
