ALTER TABLE "Comment" ADD COLUMN "pendingApproval" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "ProfileRestriction" (
    "ownerId" TEXT NOT NULL,
    "restrictedId" TEXT NOT NULL,

    CONSTRAINT "ProfileRestriction_pkey" PRIMARY KEY ("ownerId", "restrictedId"),
    CONSTRAINT "ProfileRestriction_no_self_restriction" CHECK ("ownerId" <> "restrictedId")
);

CREATE INDEX "ProfileRestriction_restrictedId_idx" ON "ProfileRestriction"("restrictedId");

ALTER TABLE "ProfileRestriction" ADD CONSTRAINT "ProfileRestriction_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProfileRestriction" ADD CONSTRAINT "ProfileRestriction_restrictedId_fkey" FOREIGN KEY ("restrictedId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
