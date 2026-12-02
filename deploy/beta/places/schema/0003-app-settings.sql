CREATE TABLE IF NOT EXISTS public.app_settings (
    key text PRIMARY KEY,
    value text NOT NULL,
    updated_at integer NOT NULL
);

INSERT INTO public.app_settings (key, value, updated_at)
VALUES ('blog_enabled', '1', EXTRACT(EPOCH FROM now())::integer)
ON CONFLICT (key) DO NOTHING;
