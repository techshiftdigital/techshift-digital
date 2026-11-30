# Article content schema (v1)

Articles are private source records stored by locale so translated articles may use the same slug:

- `content/articles/en/<slug>.json`
- `content/articles/es/<slug>.json`
- `content/articles/pt-br/<slug>.json`

`content/articles-index.json` is the private lightweight dashboard index. It is committed with article edits in the same Git commit and is never copied to the public build. Run `npm run rebuild:index` only for recovery or migration.

Required article fields: `version`, `slug`, `status`, `language`, `translationKey`, `title`, `description`, `category`, `publishedAt`, `author`, and `blocks`.

Use the same lowercase hyphenated `translationKey` for all language versions. Slugs may be identical or different between languages. Published translations are connected through HTML and sitemap `hreflang` links and through the article language selector.

Supported blocks: `heading` (H2/H3), `paragraph` (safe inline markup), `image`, `youtube`, `list`, and `table`.

Drafts and the private index remain outside `public/` and `dist/`. Only published articles appear in public HTML, listings, sitemap, and `data/articles.json`.
