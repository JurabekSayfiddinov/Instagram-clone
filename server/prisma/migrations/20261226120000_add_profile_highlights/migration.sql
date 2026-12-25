CREATE TABLE "Highlight" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Highlight_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Highlight_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "HighlightStory" (
    "highlightId" TEXT NOT NULL,
    "momentId" TEXT NOT NULL,
    CONSTRAINT "HighlightStory_pkey" PRIMARY KEY ("highlightId", "momentId"),
    CONSTRAINT "HighlightStory_highlightId_fkey" FOREIGN KEY ("highlightId") REFERENCES "Highlight"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "HighlightStory_momentId_fkey" FOREIGN KEY ("momentId") REFERENCES "Moment"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "Highlight_userId_createdAt_idx" ON "Highlight"("userId", "createdAt");
CREATE INDEX "HighlightStory_momentId_idx" ON "HighlightStory"("momentId");
