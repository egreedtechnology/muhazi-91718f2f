CREATE TABLE public.patient_care_conversations (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  messages JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  CONSTRAINT patient_care_conversations_messages_array CHECK (jsonb_typeof(messages) = 'array'),
  CONSTRAINT patient_care_conversations_message_limit CHECK (jsonb_array_length(messages) <= 100)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.patient_care_conversations TO authenticated;
GRANT ALL ON public.patient_care_conversations TO service_role;

ALTER TABLE public.patient_care_conversations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Patients manage their own care conversation"
ON public.patient_care_conversations
FOR ALL
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.set_patient_care_conversation_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER set_patient_care_conversation_updated_at
BEFORE UPDATE ON public.patient_care_conversations
FOR EACH ROW
EXECUTE FUNCTION public.set_patient_care_conversation_updated_at();