ALTER TABLE "WalletTransfer"
    ADD COLUMN IF NOT EXISTS "feeAmount" DECIMAL(18,2) NOT NULL DEFAULT 0;

ALTER TABLE "InspectionRequest"
    ADD COLUMN IF NOT EXISTS "listingId" UUID,
    ADD COLUMN IF NOT EXISTS "previewDeliveredAt" TIMESTAMP(3),
    ADD COLUMN IF NOT EXISTS "previewTicketId" UUID,
    ADD COLUMN IF NOT EXISTS "previewVideoPublicId" TEXT,
    ADD COLUMN IF NOT EXISTS "previewVideoUrl" TEXT,
    ALTER COLUMN "auctionId" DROP NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'InspectionRequest_listingId_fkey'
          AND conrelid = '"InspectionRequest"'::regclass
    ) THEN
        ALTER TABLE "InspectionRequest"
            ADD CONSTRAINT "InspectionRequest_listingId_fkey"
            FOREIGN KEY ("listingId") REFERENCES "Listing"("id")
            ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'SupportTicket_orderId_fkey'
          AND conrelid = '"SupportTicket"'::regclass
    ) THEN
        ALTER TABLE "SupportTicket"
            ADD CONSTRAINT "SupportTicket_orderId_fkey"
            FOREIGN KEY ("orderId") REFERENCES "Order"("id")
            ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'Conversation_orderId_fkey'
          AND conrelid = '"Conversation"'::regclass
    ) THEN
        ALTER TABLE "Conversation"
            ADD CONSTRAINT "Conversation_orderId_fkey"
            FOREIGN KEY ("orderId") REFERENCES "Order"("id")
            ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'Conversation_buyerCompanyId_fkey'
          AND conrelid = '"Conversation"'::regclass
    ) THEN
        ALTER TABLE "Conversation"
            ADD CONSTRAINT "Conversation_buyerCompanyId_fkey"
            FOREIGN KEY ("buyerCompanyId") REFERENCES "Company"("id")
            ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'Conversation_sellerCompanyId_fkey'
          AND conrelid = '"Conversation"'::regclass
    ) THEN
        ALTER TABLE "Conversation"
            ADD CONSTRAINT "Conversation_sellerCompanyId_fkey"
            FOREIGN KEY ("sellerCompanyId") REFERENCES "Company"("id")
            ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'ChatMessage_conversationId_fkey'
          AND conrelid = '"ChatMessage"'::regclass
    ) THEN
        ALTER TABLE "ChatMessage"
            ADD CONSTRAINT "ChatMessage_conversationId_fkey"
            FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id")
            ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'ChatMessage_senderId_fkey'
          AND conrelid = '"ChatMessage"'::regclass
    ) THEN
        ALTER TABLE "ChatMessage"
            ADD CONSTRAINT "ChatMessage_senderId_fkey"
            FOREIGN KEY ("senderId") REFERENCES "User"("id")
            ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS "ChatMessage_conversationId_createdAt_idx"
    ON "ChatMessage"("conversationId", "createdAt");
CREATE UNIQUE INDEX IF NOT EXISTS "Conversation_orderId_key"
    ON "Conversation"("orderId");
CREATE INDEX IF NOT EXISTS "Conversation_buyerCompanyId_updatedAt_idx"
    ON "Conversation"("buyerCompanyId", "updatedAt");
CREATE INDEX IF NOT EXISTS "Conversation_sellerCompanyId_updatedAt_idx"
    ON "Conversation"("sellerCompanyId", "updatedAt");
CREATE INDEX IF NOT EXISTS "SupportTicket_orderId_idx"
    ON "SupportTicket"("orderId");
