CREATE TABLE "CustomerNotification" (
  "id" TEXT NOT NULL,
  "customerId" TEXT NOT NULL,
  "text" TEXT NOT NULL,
  "authorId" TEXT NOT NULL,
  "authorName" TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "readAt" TIMESTAMPTZ(3),
  "emailStatus" TEXT NOT NULL DEFAULT 'disabled',
  "emailSentAt" TIMESTAMPTZ(3),
  CONSTRAINT "CustomerNotification_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CustomerNotification_customerId_createdAt_idx" ON "CustomerNotification"("customerId", "createdAt");
CREATE INDEX "CustomerNotification_customerId_readAt_idx" ON "CustomerNotification"("customerId", "readAt");

ALTER TABLE "CustomerNotification" ADD CONSTRAINT "CustomerNotification_customerId_fkey"
  FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CustomerNotification" ADD CONSTRAINT "CustomerNotification_authorId_fkey"
  FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE public."CustomerNotification" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."CustomerNotification" FROM PUBLIC;
DO $$
DECLARE browser_role text;
BEGIN
  FOREACH browser_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = browser_role) THEN
      EXECUTE format('REVOKE ALL ON TABLE public."CustomerNotification" FROM %I', browser_role);
    END IF;
  END LOOP;
END;
$$;
