# Rust build and PostgreSQL schema

This directory contains the Rust service, the production Docker build, the catalog and document exporters, and the SQL grants for existing installations.

- Start the complete developer stack from the repository root with `./scripts/dev.sh`. It uses a dedicated local PostgreSQL volume, synthetic accounts and a proxy bound to loopback.
- Run the Rust HTTP suite against a fresh Compose project with `./scripts/test-api.sh`.
- Build the Linux production release with `deploy/build-rust-release.sh EMPTY_DIRECTORY`. The production artifact logic remains in the `places` Docker target.
- For an empty PostgreSQL database, the Rust binary's `init-schema` command installs the baseline using the owner's `WIRING_SCHEMA_DATABASE_URL`. The same command then applies migrations listed in `schema.rs` that are not yet recorded in `app_migrations`. Apply the grants appropriate to the service roles before exposing an installation. An existing database that already has `rust_baseline_0001` receives those migrations on the next `init-schema`. Databases that were never bootstrapped this way still need their SQL applied separately. The microblog migration is `posts_0002`; its role grants are `grants/47-public-posts.sql`, and the route flag is `WIRING_PUBLIC_POSTS=1`. The admin switch stores `blog_enabled` in `app_settings` (`app_settings_0003`, grants `48-app-settings.sql`). A missing row leaves the microblog on.

The directory name is historical. Development and CI do not access the public beta server.
