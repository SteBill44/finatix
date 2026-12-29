DROP POLICY IF EXISTS "Authenticated can insert performance logs" ON public.performance_logs;

CREATE POLICY "Users can insert their own performance logs"
  ON public.performance_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (select auth.uid()));