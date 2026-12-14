CREATE TABLE "friend_requests" (
    "id" TEXT NOT NULL,
    "pairKey" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "friend_requests_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "friend_requests_pairKey_key" ON "friend_requests"("pairKey");
CREATE INDEX "friend_requests_recipientId_status_idx" ON "friend_requests"("recipientId", "status");
CREATE INDEX "friend_requests_senderId_status_idx" ON "friend_requests"("senderId", "status");
ALTER TABLE "friend_requests" ADD CONSTRAINT "friend_requests_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "friend_requests" ADD CONSTRAINT "friend_requests_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
