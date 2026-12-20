-- Phone number of the delivery driver, on incoming and outgoing mail.
ALTER TABLE "incoming_mails" ADD COLUMN "driverPhone" TEXT;
ALTER TABLE "outgoing_mails" ADD COLUMN "driverPhone" TEXT;
