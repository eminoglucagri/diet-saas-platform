-- 1) Seed badges (idempotent)
INSERT INTO public.badges (code, name, description, icon, criteria, display_order, is_active) VALUES
  ('weight_5kg', '5 Kilo Verdim', 'İlk ölçümünden bu yana 5 kg verdin. Harika!', '🏆', '{"type":"weight_loss","kg":5}'::jsonb, 10, true),
  ('streak_7days', '7 Gün Üst Üste', '7 gün üst üste yemek günlüğü tuttun.', '🔥', '{"type":"log_streak","days":7}'::jsonb, 20, true),
  ('calorie_hit', 'Hedef Kaloriyi Tutturdum', 'Bir günde hedef kalorinin ±%10 aralığında kaldın.', '🎯', '{"type":"calorie_hit","tolerance":0.1}'::jsonb, 30, true)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  icon = EXCLUDED.icon,
  criteria = EXCLUDED.criteria,
  display_order = EXCLUDED.display_order,
  is_active = EXCLUDED.is_active;

-- 2) Helper: award badge if not already awarded
CREATE OR REPLACE FUNCTION public.award_badge(_client_id uuid, _badge_code text, _notes text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _badge_id uuid;
BEGIN
  SELECT id INTO _badge_id FROM public.badges WHERE code = _badge_code AND is_active = true;
  IF _badge_id IS NULL THEN RETURN; END IF;
  INSERT INTO public.user_badges (client_id, badge_id, notes)
  SELECT _client_id, _badge_id, _notes
  WHERE NOT EXISTS (
    SELECT 1 FROM public.user_badges WHERE client_id = _client_id AND badge_id = _badge_id
  );
END;
$$;

-- 3) Trigger: 5 kg weight loss on measurements insert/update
CREATE OR REPLACE FUNCTION public.check_weight_loss_badge()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _first_weight numeric;
BEGIN
  IF NEW.weight_kg IS NULL THEN RETURN NEW; END IF;
  SELECT weight_kg INTO _first_weight
  FROM public.measurements
  WHERE client_id = NEW.client_id AND weight_kg IS NOT NULL
  ORDER BY measured_at ASC, created_at ASC
  LIMIT 1;
  IF _first_weight IS NOT NULL AND (_first_weight - NEW.weight_kg) >= 5 THEN
    PERFORM public.award_badge(NEW.client_id, 'weight_5kg',
      'İlk ölçüm: ' || _first_weight || ' kg → ' || NEW.weight_kg || ' kg');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_weight_loss_badge ON public.measurements;
CREATE TRIGGER trg_weight_loss_badge
AFTER INSERT OR UPDATE OF weight_kg ON public.measurements
FOR EACH ROW EXECUTE FUNCTION public.check_weight_loss_badge();

-- 4) Trigger: 7-day streak + daily calorie hit on food_logs insert
CREATE OR REPLACE FUNCTION public.check_food_log_badges()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _streak int;
  _last_date date;
  _check_date date;
  _has_log boolean;
  _day_total numeric;
  _target int;
BEGIN
  -- 7-day consecutive streak ending at NEW.log_date
  _streak := 0;
  _check_date := NEW.log_date;
  LOOP
    SELECT EXISTS (
      SELECT 1 FROM public.food_logs
      WHERE client_id = NEW.client_id AND log_date = _check_date
    ) INTO _has_log;
    EXIT WHEN NOT _has_log;
    _streak := _streak + 1;
    _check_date := _check_date - INTERVAL '1 day';
    EXIT WHEN _streak >= 7;
  END LOOP;
  IF _streak >= 7 THEN
    PERFORM public.award_badge(NEW.client_id, 'streak_7days',
      '7 gün üst üste log (son: ' || NEW.log_date || ')');
  END IF;

  -- Calorie hit: daily total within ±10% of active plan target
  SELECT daily_calorie_target INTO _target
  FROM public.diet_plans
  WHERE client_id = NEW.client_id AND is_active = true
  ORDER BY updated_at DESC LIMIT 1;

  IF _target IS NOT NULL AND _target > 0 THEN
    SELECT COALESCE(SUM(calories), 0) INTO _day_total
    FROM public.food_logs
    WHERE client_id = NEW.client_id AND log_date = NEW.log_date;
    IF _day_total >= _target * 0.9 AND _day_total <= _target * 1.1 THEN
      PERFORM public.award_badge(NEW.client_id, 'calorie_hit',
        NEW.log_date || ': ' || _day_total || '/' || _target || ' kcal');
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_food_log_badges ON public.food_logs;
CREATE TRIGGER trg_food_log_badges
AFTER INSERT OR UPDATE ON public.food_logs
FOR EACH ROW EXECUTE FUNCTION public.check_food_log_badges();