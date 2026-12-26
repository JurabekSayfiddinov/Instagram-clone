CREATE TABLE "SavedPost" (
    "userId" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SavedPost_pkey" PRIMARY KEY ("userId", "postId")
);

CREATE INDEX "SavedPost_userId_createdAt_postId_idx" ON "SavedPost"("userId", "createdAt", "postId");
CREATE INDEX "SavedPost_postId_idx" ON "SavedPost"("postId");

ALTER TABLE "SavedPost" ADD CONSTRAINT "SavedPost_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SavedPost" ADD CONSTRAINT "SavedPost_postId_fkey"
    FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;
