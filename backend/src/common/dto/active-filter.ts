import { Transform } from 'class-transformer';

/**
 * Converts the query parameter ?active=true / ?active=false to a boolean.
 * Missing: stays undefined (the service then applies its default value).
 */
export const ToBoolean = () =>
  Transform(({ value }) => (value === undefined ? undefined : value === 'true' || value === true));
