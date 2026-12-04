DROP POLICY IF EXISTS "Anyone can submit messages" ON public.messages;
CREATE POLICY "Anyone can submit valid new messages" ON public.messages
FOR INSERT TO anon, authenticated
WITH CHECK (
  is_read = false AND read_at IS NULL AND read_by IS NULL
  AND archived_at IS NULL AND archived_by IS NULL
  AND char_length(btrim(full_name)) BETWEEN 2 AND 100
  AND char_length(btrim(phone)) BETWEEN 7 AND 20
  AND (email IS NULL OR char_length(email) <= 255)
  AND char_length(btrim(subject)) BETWEEN 2 AND 200
  AND char_length(btrim(message)) BETWEEN 5 AND 2000
);