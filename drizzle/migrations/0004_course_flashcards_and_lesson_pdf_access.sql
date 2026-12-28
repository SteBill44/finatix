-- Official course flashcard decks: readable by students with access to the course.
GRANT SELECT ON public.flashcard_decks, public.flashcards TO authenticated;

DROP POLICY IF EXISTS "Students can view official course decks" ON public.flashcard_decks;
CREATE POLICY "Students can view official course decks"
  ON public.flashcard_decks FOR SELECT TO authenticated
  USING (
    is_system_generated = true
    AND course_id IS NOT NULL
    AND public.has_course_access((select auth.uid()), course_id)
  );

DROP POLICY IF EXISTS "Students can view official course cards" ON public.flashcards;
CREATE POLICY "Students can view official course cards"
  ON public.flashcards FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.flashcard_decks d
      WHERE d.id = flashcards.deck_id
        AND d.is_system_generated = true
        AND d.course_id IS NOT NULL
        AND public.has_course_access((select auth.uid()), d.course_id)
    )
  );

CREATE INDEX IF NOT EXISTS flashcard_decks_course_id_idx ON public.flashcard_decks (course_id);
CREATE INDEX IF NOT EXISTS flashcards_deck_id_idx ON public.flashcards (deck_id);

-- Lesson PDFs in the private resources bucket: readable when a lesson's notes or
-- a lesson download in a course the user can access points at the file.
DROP POLICY IF EXISTS "Enrolled users can view resources" ON storage.objects;
CREATE POLICY "Enrolled users can view resources"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'resources'
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.is_master_admin(auth.uid())
      OR EXISTS (
        SELECT 1
        FROM public.lesson_resources lr
        JOIN public.lessons l ON l.id = lr.lesson_id
        JOIN public.enrollments e ON e.course_id = l.course_id
        WHERE e.user_id = auth.uid()
          AND lr.file_url LIKE ('%/' || objects.name)
      )
      OR (
        objects.name LIKE 'lesson-pdfs/%'
        AND EXISTS (
          SELECT 1
          FROM public.lessons l
          WHERE (
              position(('/resources/' || objects.name) in coalesce(l.content, '')) > 0
              OR EXISTS (
                SELECT 1 FROM public.lesson_resources lr
                WHERE lr.lesson_id = l.id
                  AND position(('/resources/' || objects.name) in lr.file_url) > 0
              )
            )
            AND public.has_course_access(auth.uid(), l.course_id)
        )
      )
    )
  );