import type { SiteSettings } from '../../generated/prisma/client.js';

/**
 * Reminder delays specific to a site, in days (REL-05).
 *
 * Mirrors the `SiteSettings` table (backend/prisma/schema.prisma).
 * If a field is added to the schema, TypeScript reports that it is missing here.
 */
export class SiteSettingsEntity implements SiteSettings {
  id: string;
  siteId: string;
  reminder1Delay: number;
  reminder2Delay: number;
  managerAlertDelay: number;
  returnDelay: number;

  constructor(data: SiteSettings) {
    Object.assign(this, data);
  }
}
