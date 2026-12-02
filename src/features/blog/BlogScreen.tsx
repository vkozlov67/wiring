import { getLocale, tr } from "@/lib/i18n";
import { useEffect, useRef, useState } from "preact/hooks";
import type { JSX } from "preact";
import { AppHeader, Button, Modal, ProfileMenu, Textarea } from "@/components/ui";
import { getErrorMessage } from "@/lib/get-error-message";
import { wallPostedAt } from "@/lib/wall-months";
import { profileMenuAvatarUrl } from "@/lib/profile-photo";
import type { BlogHostBridge, BlogPost } from "./types";
import styles from "./BlogScreen.module.css";

const MAX = 500;

const avatarUrl = (basePath: string, photo: string | undefined, name: string) => {
  if (photo) return photo.startsWith("/") ? `${basePath}${photo}` : photo;
  const initial = [...name.trim()][0]?.toUpperCase() || "?";
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#303448"/><text x="32" y="32" dominant-baseline="central" text-anchor="middle" fill="#d8ff3c" font-size="26" font-family="Georgia">${initial}</text></svg>`)}`;
};

export function BlogScreen({ host }: { host: BlogHostBridge }) {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<BlogPost | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const sendingRef = useRef(false);

  useEffect(() => () => requestRef.current?.abort(), []);

  const load = async () => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setLoading(true);
    try {
      const data = await host.api("/api/posts", { signal: controller.signal });
      if (!controller.signal.aborted) {
        setPosts(data.posts || []);
        setError("");
      }
    } catch (caught) {
      if (!controller.signal.aborted) setError(getErrorMessage(caught));
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    return () => requestRef.current?.abort();
    // The host bridge is rebuilt on each shell render; reload only when the screen mounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const navigate = (view: string, params?: Record<string, string | number>) => (event: JSX.TargetedMouseEvent<HTMLAnchorElement | HTMLButtonElement>) => {
    event.preventDefault();
    host.navigate(view, params);
  };

  const publish = async () => {
    const text = body.trim();
    if (!text) {
      setError(tr("Напиши хотя бы несколько слов"));
      return;
    }
    if (sendingRef.current) return;
    sendingRef.current = true;
    setBusy(true);
    setError("");
    try {
      const data = await host.api("/api/posts", { method: "POST", body: JSON.stringify({ body: text }) });
      setPosts(data.posts || []);
      setBody("");
      host.toast(tr("Запись опубликована"));
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      sendingRef.current = false;
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!pendingDelete || sendingRef.current) return;
    sendingRef.current = true;
    setBusy(true);
    setError("");
    try {
      const data = await host.api(`/api/posts/${pendingDelete.id}`, { method: "DELETE" });
      setPosts(data.posts || []);
      setPendingDelete(null);
      host.toast(tr("Запись удалена"));
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      sendingRef.current = false;
      setBusy(false);
    }
  };

  const guest = Boolean(host.user?.guest);
  const count = [...body].length;

  return (
    <div class={styles.root}>
      <AppHeader
        homeHref={host.hrefFor("home")}
        onHomeClick={navigate("home")}
        sectionTitle={tr("Микроблог")}
        showThemeSwatches
        onThemeSelect={host.onThemeSelect}
        rightSlot={host.user && !guest ? (
          <ProfileMenu
            avatarUrl={profileMenuAvatarUrl(host.basePath, host.user.photo)}
            userName={String(host.user.name || "")}
            isPlus={Boolean(host.user.plus)}
            profileHref={host.hrefFor("profile")}
            consentsHref={host.hrefFor("consents")}
            plusHref={host.hrefFor("plus")}
            notificationsHref={host.hrefFor("notifications")}
            archiveHref={host.hrefFor("archive")}
            onProfileClick={navigate("profile")}
            onConsentsClick={navigate("consents")}
            onPlusClick={navigate("plus")}
            onNotificationsClick={navigate("notifications")}
            onArchiveClick={navigate("archive")}
            onLogout={host.onLogout}
          />
        ) : <a class="icon-btn profile-slot" href={host.hrefFor("login")} onClick={navigate("login")} aria-label={tr("войти")}>♡</a>}
      />
      <main class={styles.content}>
        <p class={styles.intro}>{tr("Короткая запись для людей, которые могут видеть твою анкету. До 500 символов.")}</p>
        {host.user && !guest ? (
          <form class={styles.composer} onSubmit={(event) => { event.preventDefault(); void publish(); }}>
            <Textarea
              label={tr("О чём ты сейчас думаешь?")}
              name="post"
              id="blog-body"
              rows={4}
              maxLength={MAX}
              value={body}
              onInput={(event) => setBody(event.currentTarget.value)}
            />
            <p class={styles.counter} aria-live="polite">{tr("{0} из 500", count)}</p>
            <Button type="submit" loading={busy} disabled={busy || !body.trim()}>{tr("Опубликовать")}</Button>
          </form>
        ) : null}
        {error ? <p class={styles.error} role="alert">{error}</p> : null}
        {loading ? <p class={styles.empty}>{tr("загрузка…")}</p> : null}
        {!loading && !posts.length ? <p class={styles.empty}>{tr("Записей пока нет. Можно начать со своей.")}</p> : null}
        {posts.length ? (
          <ul class={styles.feed}>
            {posts.map((post) => (
              <li class={styles.post} key={post.id}>
                <div class={styles.head}>
                  <img class={styles.avatar} src={avatarUrl(host.basePath, post.photo, post.name)} alt="" />
                  <div class={styles.who}>
                    <a href={host.hrefFor("person", { id: post.user_id })} onClick={navigate("person", { id: post.user_id })}>{post.name}{post.age ? `, ${post.age}` : ""}</a>
                    <span class={styles.when}>{wallPostedAt(post.created_at, new Date(), getLocale())}{post.city ? ` · ${post.city}` : ""}</span>
                  </div>
                </div>
                <p class={styles.body}>{post.body}</p>
                {post.own ? <Button variant="ghost" slim className={styles.remove} disabled={busy} onClick={() => setPendingDelete(post)}>{tr("Удалить запись")}</Button> : null}
              </li>
            ))}
          </ul>
        ) : null}
      </main>
      <Modal
        isOpen={pendingDelete !== null}
        onClose={() => { if (!busy) setPendingDelete(null); }}
        title={tr("Удалить запись?")}
        footer={<><Button variant="ghost" slim disabled={busy} onClick={() => setPendingDelete(null)}>{tr("Отмена")}</Button><Button variant="solid" slim loading={busy} disabled={busy} onClick={() => void remove()}>{tr("Удалить")}</Button></>}
      >
        <p class={styles.hint}>{tr("Запись исчезнет из микроблога.")}</p>
      </Modal>
    </div>
  );
}
