-- CreateTable
CREATE TABLE "inventory_email_runs" (
    "id" TEXT NOT NULL,
    "triggeredById" TEXT,
    "headline" TEXT,
    "totalOptedIn" INTEGER NOT NULL,
    "sent" INTEGER NOT NULL,
    "failed" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_email_runs_pkey" PRIMARY KEY ("id")
);
