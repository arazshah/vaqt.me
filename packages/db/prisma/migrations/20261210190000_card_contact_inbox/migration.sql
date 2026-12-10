ALTER TABLE "cards"
  ADD COLUMN "contactEmail" TEXT,
  ADD COLUMN "bankCardNumber" TEXT,
  ADD COLUMN "iban" TEXT,
  ADD COLUMN "showEmail" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "showBankCard" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "showIban" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "messagingEnabled" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "card_message_threads" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "cardId" TEXT NOT NULL REFERENCES "cards"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "guestHash" TEXT NOT NULL,
  "guestName" TEXT NOT NULL,
  "unread" INTEGER NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "card_messages" (
  "id" SERIAL NOT NULL PRIMARY KEY,
  "threadId" TEXT NOT NULL REFERENCES "card_message_threads"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "fromOwner" BOOLEAN NOT NULL,
  "body" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX "card_message_threads_cardId_guestHash_key" ON "card_message_threads"("cardId", "guestHash");
CREATE INDEX "card_message_threads_cardId_updatedAt_id_idx" ON "card_message_threads"("cardId", "updatedAt", "id");
CREATE INDEX "card_messages_threadId_id_idx" ON "card_messages"("threadId", "id");
