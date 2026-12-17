import type { Notification } from '../../generated/prisma/client.js';
import type { Channel, SendStatus, NotificationType } from '../../generated/prisma/enums.js';

/**
 * History of every message sent (NOT-03).
 *
 * Mirrors the `Notification` table (backend/prisma/schema.prisma).
 * If a field is added to the schema, TypeScript reports that it is missing here.
 */
export class NotificationEntity implements Notification {
  id: string;
  mailId: string | null;
  recipientEmail: string;
  channel: Channel;
  type: NotificationType;
  sendStatus: SendStatus;
  /** Number of send attempts (3 at most automatically). */
  attempts: number;
  error: string | null;
  sentAt: Date;

  constructor(data: Notification) {
    Object.assign(this, data);
  }
}
