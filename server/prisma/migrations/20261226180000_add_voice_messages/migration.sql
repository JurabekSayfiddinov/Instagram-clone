-- Voice messages in Direct (only adds columns, nothing is dropped)
ALTER TABLE "Message" ADD COLUMN IF NOT EXISTS "audioUrl" TEXT;
ALTER TABLE "Message" ADD COLUMN IF NOT EXISTS "audioDuration" INTEGER;
