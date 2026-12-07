CREATE OR REPLACE FUNCTION public.guard_appointment_overlap() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF TG_OP = 'UPDATE' AND NEW.appointment_date = OLD.appointment_date AND NEW.appointment_time = OLD.appointment_time AND NEW.duration_minutes = OLD.duration_minutes AND NEW.status = OLD.status THEN RETURN NEW; END IF;
 IF NEW.status = 'cancelled' THEN RETURN NEW; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('clinic-appointments:' || NEW.appointment_date::text, 0));
 IF EXISTS (SELECT 1 FROM public.appointments a WHERE a.appointment_date=NEW.appointment_date AND a.id <> NEW.id AND a.status <> 'cancelled' AND a.appointment_time < NEW.appointment_time + make_interval(mins => NEW.duration_minutes) AND a.appointment_time + make_interval(mins => a.duration_minutes) > NEW.appointment_time) THEN
 RAISE EXCEPTION 'That appointment time overlaps another booking. Please choose another time.' USING ERRCODE='23P01';
 END IF;
 RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.guard_appointment_overlap() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER guard_appointment_overlap BEFORE INSERT OR UPDATE ON public.appointments FOR EACH ROW EXECUTE FUNCTION public.guard_appointment_overlap();
CREATE OR REPLACE FUNCTION public.confirm_care_booking(p_booking_id uuid, p_name text, p_phone text, p_service_id uuid, p_date date, p_time time) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE patient uuid; duration integer; hours jsonb;
BEGIN
 IF length(trim(p_name)) NOT BETWEEN 1 AND 100 OR length(trim(p_phone)) NOT BETWEEN 6 AND 30 THEN RAISE EXCEPTION 'Please check your name and phone number.'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('care-booking:' || p_booking_id::text,0));
 IF EXISTS(SELECT 1 FROM public.appointments WHERE id=p_booking_id) THEN RETURN jsonb_build_object('success',true,'repeated',true,'reference',p_booking_id); END IF;
 SELECT duration_minutes INTO duration FROM public.services WHERE id=p_service_id AND is_active;
 IF duration IS NULL THEN RAISE EXCEPTION 'This service is not available.'; END IF;
 SELECT setting_value INTO hours FROM public.clinic_settings WHERE setting_key='working_hours';
 IF p_date < (now() AT TIME ZONE 'Africa/Kigali')::date OR p_date > (now() AT TIME ZONE 'Africa/Kigali')::date+90 OR p_date+p_time <= (now() AT TIME ZONE 'Africa/Kigali') OR p_time < (hours->>'start')::time OR p_time+make_interval(mins=>duration) > (hours->>'end')::time OR NOT (hours->'days' ? lower(trim(to_char(p_date,'Day')))) THEN RAISE EXCEPTION 'Please choose a future time during clinic opening hours.'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('care-patient:' || trim(p_phone),0));
 SELECT id INTO patient FROM public.patients WHERE phone=trim(p_phone) ORDER BY created_at LIMIT 1;
 IF patient IS NULL THEN INSERT INTO public.patients(full_name,phone) VALUES(trim(p_name),trim(p_phone)) RETURNING id INTO patient; END IF;
 INSERT INTO public.appointments(id,patient_id,service_id,appointment_date,appointment_time,duration_minutes,status,notes) VALUES(p_booking_id,patient,p_service_id,p_date,p_time,duration,'pending','Requested through the online care assistant.');
 RETURN jsonb_build_object('success',true,'repeated',false,'reference',p_booking_id);
END; $$;
REVOKE ALL ON FUNCTION public.confirm_care_booking(uuid,text,text,uuid,date,time) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_care_booking(uuid,text,text,uuid,date,time) TO service_role;