import { tr } from "@/lib/i18n";
import { useEffect, useState } from "preact/hooks";
import { Button, Modal, Textarea } from "@/components/ui";
import { getErrorMessage } from "@/lib/get-error-message";
import { postedAt } from "@/lib/posted-at";
import styles from "./Wall.module.css";

const MAX = 500;

type WallPost = { id: number; body: string; created_at: number };

type WallProps = {
  authorId: number;
  canWrite: boolean;
  api: (path: string, init?: RequestInit) => Promise<{ posts?: WallPost[] }>;
  toast: (message: string) => void;
};

export function Wall({ authorId, canWrite, api, toast }: WallProps) {
  const [posts, setPosts] = useState<WallPost[]>([]);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<WallPost | null>(null);

  const load = async (signal?: AbortSignal) => {
    const data = await api(`/api/posts?author=${authorId}`, { signal });
    if (!signal?.aborted) setPosts(data.posts || []);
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
            label={tr("О чём ты сейчас")}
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
      {posts.length ? (
        <ul>
          {posts.map((post) => (
            <li key={post.id}>
              <p>{post.body}</p>
              <span>{postedAt(post.created_at)}</span>
              {canWrite ? <Button variant="ghost" slim disabled={busy} onClick={() => setPendingDelete(post)}>{tr("Удалить запись")}</Button> : null}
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
