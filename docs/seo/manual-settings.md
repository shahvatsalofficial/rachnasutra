# Manual search settings

These steps have no repository API. They are outside the pull request checks.

1. In Google Search Console, add the property `https://shahvatsalofficial.github.io/rachnasutra/` and place the HTML verification file at `docs/seo/google-site-verification.html`. The docs build copies it to the site when the file exists. Without that file, `npm run check:seo` prints `NOT_RUN` for verification and still passes.
2. In Bing Webmaster Tools, add the same site and place `docs/seo/BingSiteAuth.xml`. The build copies it when present.
3. IndexNow needs `docs/seo/indexnow-key.txt`. After a Pages deploy, the report-only IndexNow step pings the sitemap. A missing key prints `NOT_RUN` and does not fail the deploy.
4. GitHub Pages must keep the site on `https://shahvatsalofficial.github.io/rachnasutra/`. A custom domain is not set.

macOS check not done as of now (owner uses Windows).
