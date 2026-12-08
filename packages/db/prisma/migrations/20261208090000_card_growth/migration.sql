ALTER TABLE "users" ADD COLUMN "cardPublishedAt" TIMESTAMP(3),
  ADD COLUMN "cardReferral" TEXT;

CREATE TABLE "card_addresses" (
  "username" TEXT PRIMARY KEY,
  "userId" TEXT REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "card_addresses_userId_idx" ON "card_addresses"("userId");

INSERT INTO "card_addresses" ("username", "userId")
SELECT lower("username"), "id" FROM "users" WHERE "username" IS NOT NULL;

CREATE FUNCTION reserve_card_address() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."username" IS NOT NULL THEN
    INSERT INTO "card_addresses" ("username", "userId")
    VALUES (lower(NEW."username"), NEW."id")
    ON CONFLICT ("username") DO UPDATE SET "userId" = EXCLUDED."userId"
      WHERE "card_addresses"."userId" = EXCLUDED."userId";
    IF NOT FOUND THEN
      RAISE unique_violation USING MESSAGE = 'Card address already reserved';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER reserve_card_address_after_write
AFTER INSERT OR UPDATE OF "username" ON "users"
FOR EACH ROW EXECUTE FUNCTION reserve_card_address();
