import { getLocale, tr } from "@/lib/i18n";
import { useEffect, useState } from "preact/hooks";
import { Button, Modal, Textarea } from "@/components/ui";
import { getErrorMessage } from "@/lib/get-error-message";
import { groupWallByMonth, wallPostedAt, wallYearMarker } from "@/lib/wall-months";
import styles from "./Wall.module.css";

const MAX = 500;

type WallPost = { id: number; body: string; created_at: number };

type WallProps = {
  authorId: number;
  canWrite: boolean;
  api: (path: string, init?: RequestInit) => Promise<{ posts?: WallPost[]; months?: boolean }>;
  toast: (message: string) => void;
};

export function Wall({ authorId, canWrite, api, toast }: WallProps) {
  const [posts, setPosts] = useState<WallPost[]>([]);
  const [byMonth, setByMonth] = useState(false);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<WallPost | null>(null);

  const load = async (signal?: AbortSignal) => {
    const data = await api(`/api/posts?author=${authorId}`, { signal });
    if (!signal?.aborted) {
      setPosts(data.posts || []);
      setByMonth(data.months === true);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    setLoaded(false);
    setError("");
    load(controller.signal)
      .catch((caught) => { if (!controller.signal.aborted && canWrite) setError(getErrorMessage(caught)); })
      .finally(() => { if (!controller.signal.aborted) setLoaded(true); });
    return () => controller.abort();
    // Reload when the profile changes. The api bridge is rebuilt with the shell.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authorId, canWrite]);

  const publish = async () => {
    const text = body.trim();
    if (!text) {
      setError(tr("Напиши хотя бы несколько слов"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api("/api/posts", { method: "POST", body: JSON.stringify({ body: text }) });
      setBody("");
      await load();
      toast(tr("Запись опубликована"));
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!pendingDelete) return;
    setBusy(true);
    setError("");
    try {
      await api(`/api/posts/${pendingDelete.id}`, { method: "DELETE" });
      setPendingDelete(null);
      await load();
      toast(tr("Запись удалена"));
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  if (!canWrite && (!loaded || !posts.length)) return null;

  return (
    <section class={styles.wall} aria-label={tr("Стена")}>
      <h2>{tr("Стена")}</h2>
      {canWrite ? (
        <form class={styles.composer} onSubmit={(event) => { event.preventDefault(); void publish(); }}>
          <p class={styles.intro}>{tr("Короткая запись для людей, которые могут видеть твою анкету. До 500 символов.")}</p>
          <Textarea
            label={tr("О чём ты сейчас думаешь?")}
            name="post"
            rows={3}
            maxLength={MAX}
            value={body}
            onInput={(event) => setBody(event.currentTarget.value)}
          />
          <p class={styles.counter}>{tr("{0} из 500", [...body].length)}</p>
          <Button type="submit" loading={busy} disabled={busy || !body.trim()}>{tr("Опубликовать")}</Button>
        </form>
      ) : null}
      {error ? <p class={styles.error} role="alert">{error}</p> : null}
      {loaded && canWrite && !posts.length ? <p class={styles.empty}>{tr("На стене пока пусто.")}</p> : null}
      {posts.length ? byMonth ? <MonthTimeline posts={posts} canWrite={canWrite} busy={busy} onDelete={setPendingDelete} /> : (
        <ul class={styles.posts}>
          {posts.map((post) => (
            <li key={post.id} class={canWrite ? styles.withRemove : undefined}>
              <p>{post.body}</p>
              <PostTime seconds={post.created_at} />
              {canWrite ? <RemovePost busy={busy} onClick={() => setPendingDelete(post)} /> : null}
            </li>
          ))}
        </ul>
      ) : null}
      <Modal
        isOpen={pendingDelete !== null}
        onClose={() => { if (!busy) setPendingDelete(null); }}
        title={tr("Удалить запись?")}
        footer={<><Button variant="ghost" slim disabled={busy} onClick={() => setPendingDelete(null)}>{tr("Отмена")}</Button><Button variant="solid" slim loading={busy} disabled={busy} onClick={() => void remove()}>{tr("Удалить")}</Button></>}
      >
        <p class={styles.hint}>{tr("Запись исчезнет со стены.")}</p>
      </Modal>
    </section>
  );
}

function PostTime({ seconds }: { seconds: number }) {
  return <time dateTime={new Date(seconds * 1000).toISOString()}>{wallPostedAt(seconds, new Date(), getLocale())}</time>;
}

function RemovePost({ busy, onClick }: { busy: boolean; onClick: () => void }) {
  return (
    <button type="button" class={styles.remove} disabled={busy} onClick={onClick} aria-label={tr("Удалить запись")} title={tr("Удалить запись")}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
      </svg>
    </button>
  );
}

function MonthTimeline({ posts, canWrite, busy, onDelete }: {
  posts: WallPost[];
  canWrite: boolean;
  busy: boolean;
  onDelete: (post: WallPost) => void;
}) {
  const nowYear = new Date().getFullYear();
  const groups = groupWallByMonth(posts);
  return (
    <div class={styles.timeline}>
      {groups.map((group, index) => {
        const showYear = wallYearMarker(group.year, index === 0 ? null : groups[index - 1].year, nowYear);
        const month = new Intl.DateTimeFormat(getLocale(), { month: "long" }).format(new Date(group.year, group.month, 1));
        return (
          <section key={`${group.year}-${group.month}`}>
            {showYear ? <p class={styles.year}>{group.year}</p> : null}
            <h3 class={styles.month}>{month}</h3>
            <ul class={styles.posts}>
              {group.posts.map((post) => (
                <li key={post.id} class={canWrite ? styles.withRemove : undefined}>
                  <p>{post.body}</p>
                  <PostTime seconds={post.created_at} />
                  {canWrite ? <RemovePost busy={busy} onClick={() => onDelete(post)} /> : null}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
