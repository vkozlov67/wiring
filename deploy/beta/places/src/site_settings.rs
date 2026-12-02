use std::env;

use crate::chat_write::TransactionResult;

pub(crate) fn blog_deployed() -> bool {
    env::var("WIRING_PUBLIC_POSTS").as_deref() == Ok("1")
}

pub(crate) async fn blog_enabled(tx: &tokio_postgres::Transaction<'_>) -> TransactionResult<bool> {
    if !blog_deployed() { return Ok(false); }
    let exists: bool = tx.query_one("SELECT to_regclass('public.app_settings') IS NOT NULL", &[]).await?.get(0);
    if !exists { return Ok(true); }
    let readable: bool = tx.query_one("SELECT has_table_privilege('public.app_settings', 'SELECT')", &[]).await?.get(0);
    if !readable { return Ok(true); }
    let row = tx.query_opt("SELECT value FROM public.app_settings WHERE key = 'blog_enabled'", &[]).await?;
    Ok(row.map(|row| row.get::<_, &str>(0) == "1").unwrap_or(true))
}

pub(crate) async fn blog_toggle_ready(tx: &tokio_postgres::Transaction<'_>) -> TransactionResult<bool> {
    if !blog_deployed() { return Ok(false); }
    let exists: bool = tx.query_one("SELECT to_regclass('public.app_settings') IS NOT NULL", &[]).await?.get(0);
    if !exists { return Ok(false); }
    let ready: bool = tx.query_one("SELECT has_table_privilege('public.app_settings', 'SELECT')
        AND has_table_privilege('public.app_settings', 'INSERT')
        AND has_table_privilege('public.app_settings', 'UPDATE')", &[]).await?.get(0);
    Ok(ready)
}

pub(crate) async fn wall_month_author(tx: &tokio_postgres::Transaction<'_>, author: i64) -> TransactionResult<bool> {
    let exists: bool = tx.query_one("SELECT to_regclass('public.app_settings') IS NOT NULL", &[]).await?.get(0);
    if !exists { return Ok(false); }
    let readable: bool = tx.query_one("SELECT has_table_privilege('public.app_settings', 'SELECT')", &[]).await?.get(0);
    if !readable { return Ok(false); }
    let row = tx.query_opt("SELECT value FROM public.app_settings WHERE key = 'wall_month_authors'", &[]).await?;
    let Some(row) = row else { return Ok(false); };
    let value: &str = row.get(0);
    Ok(value.split(',').any(|item| item.trim().parse::<i64>().ok() == Some(author)))
}

pub(crate) async fn set_blog_enabled(tx: &tokio_postgres::Transaction<'_>, enabled: bool, now: i64) -> TransactionResult<bool> {
    if !blog_toggle_ready(tx).await? { return Ok(false); }
    let value = if enabled { "1" } else { "0" };
    tx.execute("INSERT INTO public.app_settings (key, value, updated_at) VALUES ('blog_enabled', $1, $2::bigint)
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at",
        &[&value, &now]).await?;
    Ok(true)
}
