-- Calls in Direct (only creates a new table, nothing is dropped)
CREATE TABLE IF NOT EXISTS "Call" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "callerId" TEXT NOT NULL,
    "calleeId" TEXT NOT NULL,
    "video" BOOLEAN NOT NULL DEFAULT false,
    "offer" TEXT NOT NULL,
    "answer" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ringing',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "callerSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "calleeSeenAt" TIMESTAMP(3),
    CONSTRAINT "Call_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "Call_calleeId_status_idx" ON "Call"("calleeId", "status");
CREATE INDEX IF NOT EXISTS "Call_callerId_status_idx" ON "Call"("callerId", "status");
DO $$ BEGIN
  ALTER TABLE "Call" ADD CONSTRAINT "Call_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
