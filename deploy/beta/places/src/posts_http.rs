use axum::{Json, http::StatusCode, response::{IntoResponse, Response}};
use serde_json::{Value, json};

use crate::{chat_write::{TransactionResult, Writer}, profile_read::media_url};

const LIMIT: i64 = 40;
const MAX_CHARS: usize = 500;
const DAY: i64 = 86_400;
const GAP: i64 = 15;
const DAILY: i64 = 20;

enum Outcome {
    MissingSession,
    Banned,
    Unpublished,
    Empty,
    TooLong,
    TooFast,
    DailyLimit,
    Missing,
    Hidden,
    NotDeleted,
    Closed,
    Posts { posts: Value, months: bool },
}

pub(crate) enum Action {
    Read { author: Option<i64> },
    Create(String),
    Delete(i64),
}

pub(crate) fn author_param(query: Option<&str>) -> Result<Option<i64>, ()> {
    let mut author = None;
    for item in query.unwrap_or("").split('&') {
        let Some((key, value)) = item.split_once('=') else { continue };
        if key != "author" { continue; }
        let id = value.parse::<i64>().map_err(|_| ())?;
        if id <= 0 { return Err(()); }
        author = Some(id);
    }
    Ok(author)
}

pub(crate) async fn serve(db: &Writer, uid: i64, action: Action, now: i64, lang: &'static str) -> Result<Response, StatusCode> {
    let gate = db.transaction(move |tx| Box::pin(async move {
        if !crate::site_settings::blog_enabled(tx).await? { return Ok(Some(Outcome::Closed)); }
        let row = tx.query_opt("SELECT COALESCE(report_banned_at,0)!=0 FROM users
            WHERE id=$1::bigint AND COALESCE(deleted_at,0)=0", &[&uid]).await?;
        let Some(row) = row else { return Ok(Some(Outcome::MissingSession)); };
        if row.get::<_, bool>(0) { return Ok(Some(Outcome::Banned)); }
        tx.execute("UPDATE users SET last_seen=$2::bigint WHERE id=$1::bigint", &[&uid, &now]).await?;
        Ok(None)
    })).await?.0;
    let result = if let Some(gate) = gate { gate } else {
        db.transaction(move |tx| Box::pin(async move {
            match action {
                Action::Read { author } => read(tx, uid, author, now).await,
                Action::Create(body) => create(tx, uid, &body, now).await,
                Action::Delete(id) => remove(tx, uid, id, now).await,
            }
        })).await?.0
    };
    let error = |status, en, ru| (status, Json(json!({"ok":false,"error":if lang == "en" { en } else { ru }}))).into_response();
    Ok(match result {
        Outcome::MissingSession => crate::account_settings::signed_out(lang),
        Outcome::Banned => crate::account_settings::report_ban_response(lang),
        Outcome::Unpublished => error(StatusCode::FORBIDDEN, "Publish your profile first", "сначала опубликуй анкету"),
        Outcome::Empty => error(StatusCode::BAD_REQUEST, "Write at least a few words", "напиши хотя бы несколько слов"),
        Outcome::TooLong => error(StatusCode::BAD_REQUEST, "A post can be at most 500 characters", "запись — не больше 500 символов"),
        Outcome::TooFast => error(StatusCode::TOO_MANY_REQUESTS, "Wait a moment before the next post", "подожди немного перед следующей записью"),
        Outcome::DailyLimit => error(StatusCode::TOO_MANY_REQUESTS, "You can publish 20 posts a day", "в день можно опубликовать 20 записей"),
        Outcome::Missing => error(StatusCode::NOT_FOUND, "Person not found", "человек не найден"),
        Outcome::Hidden => error(StatusCode::NOT_FOUND, "This person is hidden", "этот человек скрыт"),
        Outcome::NotDeleted => error(StatusCode::NOT_FOUND, "This post cannot be deleted", "эту запись нельзя удалить"),
        Outcome::Closed => error(StatusCode::NOT_FOUND, "The microblog is off", "микроблог выключен"),
        Outcome::Posts { posts, months } => Json(json!({"ok":true,"posts":posts,"months":months})).into_response(),
    })
}

async fn create(tx: &tokio_postgres::Transaction<'_>, uid: i64, raw: &str, now: i64) -> TransactionResult<Outcome> {
    let body = raw.trim();
    let chars = body.chars().count();
    if chars == 0 { return Ok(Outcome::Empty); }
    if chars > MAX_CHARS { return Ok(Outcome::TooLong); }
    let account = tx.query_opt("SELECT COALESCE(profile_setup_required,0)=0 AND age BETWEEN 18 AND 99 AND btrim(name)<>''
        FROM users WHERE id=$1::bigint AND COALESCE(deleted_at,0)=0 FOR UPDATE", &[&uid]).await?;
    let Some(account) = account else { return Ok(Outcome::MissingSession); };
    if !account.get::<_, bool>(0) { return Ok(Outcome::Unpublished); }
    let pace = tx.query_one("SELECT COALESCE(MAX(created_at),0)::bigint,
        COUNT(*) FILTER (WHERE created_at > $2::bigint)::bigint
        FROM posts WHERE user_id=$1::bigint", &[&uid, &(now - DAY)]).await?;
    if pace.get::<_, i64>(0) > now - GAP { return Ok(Outcome::TooFast); }
    if pace.get::<_, i64>(1) >= DAILY { return Ok(Outcome::DailyLimit); }
    tx.execute("INSERT INTO posts (user_id, body, created_at) VALUES ($1::bigint, $2, $3::bigint)",
        &[&uid, &body, &now]).await?;
    posts_outcome(tx, uid, None).await
}

async fn remove(tx: &tokio_postgres::Transaction<'_>, uid: i64, id: i64, now: i64) -> TransactionResult<Outcome> {
    let updated = tx.execute("UPDATE posts SET deleted_at=$3::bigint
        WHERE id=$1::bigint AND user_id=$2::bigint AND deleted_at IS NULL", &[&id, &uid, &now]).await?;
    if updated == 0 { return Ok(Outcome::NotDeleted); }
    posts_outcome(tx, uid, None).await
}

async fn read(tx: &tokio_postgres::Transaction<'_>, uid: i64, author: Option<i64>, _now: i64) -> TransactionResult<Outcome> {
    if let Some(author) = author {
        if let Some(outcome) = author_visible(tx, uid, author).await? { return Ok(outcome); }
    }
    posts_outcome(tx, uid, author).await
}

async fn posts_outcome(tx: &tokio_postgres::Transaction<'_>, uid: i64, author: Option<i64>) -> TransactionResult<Outcome> {
    let posts = list(tx, uid, author).await?;
    let months = match author {
        Some(author) => crate::site_settings::wall_month_author(tx, author).await?,
        None => false,
    };
    Ok(Outcome::Posts { posts, months })
}

async fn author_visible(tx: &tokio_postgres::Transaction<'_>, uid: i64, author: i64) -> TransactionResult<Option<Outcome>> {
    if author == uid { return Ok(None); }
    let row = tx.query_opt("SELECT email FROM users WHERE id=$1::bigint
        AND COALESCE(deleted_at,0)=0 AND COALESCE(report_banned_at,0)=0", &[&author]).await?;
    let Some(row) = row else { return Ok(Some(Outcome::Missing)); };
    let email: &str = row.get(0);
    if email.ends_with("@wiring.guest") || email == "demo@wiring.app" { return Ok(Some(Outcome::Missing)); }
    let blocked = tx.query_one("SELECT EXISTS (SELECT 1 FROM blocks
        WHERE (from_id=$1::bigint AND to_id=$2::bigint) OR (from_id=$2::bigint AND to_id=$1::bigint))",
        &[&uid, &author]).await?;
    Ok(blocked.get::<_, bool>(0).then_some(Outcome::Hidden))
}

async fn list(tx: &tokio_postgres::Transaction<'_>, uid: i64, author: Option<i64>) -> TransactionResult<Value> {
    let rows = if let Some(author) = author {
        tx.query("SELECT p.id::bigint, p.user_id::bigint, p.body, p.created_at::bigint, u.name, u.age, u.city, u.photo
            FROM posts p JOIN users u ON u.id=p.user_id
            WHERE p.deleted_at IS NULL AND p.user_id=$1::bigint
            ORDER BY p.created_at DESC, p.id DESC LIMIT $2::bigint", &[&author, &LIMIT]).await?
    } else {
        tx.query("SELECT p.id::bigint, p.user_id::bigint, p.body, p.created_at::bigint, u.name, u.age, u.city, u.photo
            FROM posts p JOIN users u ON u.id=p.user_id
            WHERE p.deleted_at IS NULL AND (
                u.id=$1::bigint OR (
                    COALESCE(u.deleted_at,0)=0 AND COALESCE(u.report_banned_at,0)=0 AND COALESCE(u.is_seed,0)=0
                    AND COALESCE(u.paused,0)=0 AND COALESCE(u.profile_setup_required,0)=0
                    AND u.age BETWEEN 18 AND 99 AND btrim(u.name)<>''
                    AND u.email NOT LIKE '%@wiring.guest' AND u.email<>'demo@wiring.app'
                    AND NOT EXISTS (SELECT 1 FROM blocks b
                        WHERE (b.from_id=$1::bigint AND b.to_id=u.id) OR (b.from_id=u.id AND b.to_id=$1::bigint))
                    AND (COALESCE(u.incognito,0)=0 OR EXISTS (SELECT 1 FROM swipes s
                        WHERE s.from_id=u.id AND s.to_id=$1::bigint AND s.direction='like'))
                )
            )
            ORDER BY p.created_at DESC, p.id DESC LIMIT $2::bigint", &[&uid, &LIMIT]).await?
    };
    let posts = rows.into_iter().map(|row| {
        let author_id: i64 = row.get(1);
        json!({
            "id": row.get::<_, i64>(0),
            "user_id": author_id,
            "name": row.get::<_, &str>(4),
            "age": row.get::<_, i32>(5),
            "city": row.get::<_, &str>(6),
            "photo": media_url(row.get(7)),
            "body": row.get::<_, &str>(2),
            "created_at": row.get::<_, i64>(3),
            "own": author_id == uid,
        })
    }).collect();
    Ok(posts)
}
