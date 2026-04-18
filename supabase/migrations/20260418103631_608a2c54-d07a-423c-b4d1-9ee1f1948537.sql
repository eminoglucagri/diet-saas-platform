-- Fix appointments RLS so anonymous visitors can submit appointment requests.
-- Split the staff ALL policy and ensure the public insert policy is unambiguous.

DROP POLICY IF EXISTS "Anyone can request appointment" ON public.appointments;
DROP POLICY IF EXISTS "Staff manages appointments" ON public.appointments;
DROP POLICY IF EXISTS "Client views own appointments" ON public.appointments;

-- Public (anon + authenticated) can submit a pending appointment request
CREATE POLICY "Public can request appointment"
ON public.appointments
FOR INSERT
TO anon, authenticated
WITH CHECK (status = 'pending'::appointment_status AND client_id IS NULL);

-- Clients see their own appointments
CREATE POLICY "Clients view own appointments"
ON public.appointments
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.clients c
    WHERE c.id = appointments.client_id AND c.user_id = auth.uid()
  )
);

-- Staff full access (split per-command to avoid PERMISSIVE NULL pitfalls)
CREATE POLICY "Staff selects appointments"
ON public.appointments
FOR SELECT
TO authenticated
USING (public.is_dietitian_or_admin(auth.uid()));

CREATE POLICY "Staff inserts appointments"
ON public.appointments
FOR INSERT
TO authenticated
WITH CHECK (public.is_dietitian_or_admin(auth.uid()));

CREATE POLICY "Staff updates appointments"
ON public.appointments
FOR UPDATE
TO authenticated
USING (public.is_dietitian_or_admin(auth.uid()))
WITH CHECK (public.is_dietitian_or_admin(auth.uid()));

CREATE POLICY "Staff deletes appointments"
ON public.appointments
FOR DELETE
TO authenticated
USING (public.is_dietitian_or_admin(auth.uid()));