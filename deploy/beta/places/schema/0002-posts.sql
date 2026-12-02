CREATE TABLE IF NOT EXISTS public.posts (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    body text NOT NULL,
    created_at integer NOT NULL,
    deleted_at integer
);

CREATE SEQUENCE IF NOT EXISTS public.posts_id_seq
    AS bigint
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.posts_id_seq OWNED BY public.posts.id;
ALTER TABLE public.posts ALTER COLUMN id SET DEFAULT nextval('public.posts_id_seq'::regclass);

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'posts_pkey') THEN
        ALTER TABLE public.posts ADD CONSTRAINT posts_pkey PRIMARY KEY (id);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'posts_user_id_fkey') THEN
        ALTER TABLE public.posts
            ADD CONSTRAINT posts_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS posts_feed_idx ON public.posts (created_at DESC, id DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS posts_author_idx ON public.posts (user_id, created_at DESC, id DESC) WHERE deleted_at IS NULL;
