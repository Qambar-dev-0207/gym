-- Defense-in-depth Row-Level Security (RLS) for Supabase PostgreSQL.
-- All app traffic goes through Next.js server APIs using Prisma (service/postgres role),
-- which enforces gymId multi-tenant isolation in application code.
-- Enabling RLS with no anon/authenticated policies blocks direct PostgREST access completely.

DO $$
DECLARE
  tbl text;
  tables text[] := ARRAY[
    'Gym',
    'User',
    'Session',
    'Plan',
    'Member',
    'MembershipTerm',
    'Bill',
    'Receipt',
    'PtPackage',
    'PtSessionLog',
    'Visit',
    'DietPlan',
    'AuditLog',
    'MessageLog',
    'Lead',
    'AuthToken'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = tbl
    ) THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
      EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', tbl);
    END IF;
  END LOOP;
END $$;
