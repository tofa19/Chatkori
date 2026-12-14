ALTER TABLE "participants" ADD COLUMN "theme" TEXT NOT NULL DEFAULT 'sage';
ALTER TABLE "conversations" ADD COLUMN "highlightId" TEXT;
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_highlightId_fkey" FOREIGN KEY ("highlightId") REFERENCES "messages"("id") ON DELETE SET NULL ON UPDATE CASCADE;
