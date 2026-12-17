# Portfolio page

Source for portfolio.velocityprotech.com.

- `../portfolio.json` holds the projects and skills. The live page re-reads it from GitHub, so edits there show up without a deploy.
- The résumé buttons point at the newest `YYYY-MM-DD/*.pdf` in this repo.
- `public/` is the page. `functions/resume.js` serves `/resume`, which opens the newest résumé in the browser.

After changing anything in `site/`, build and deploy:

    python3 build.py
    npx wrangler pages deploy dist --project-name mahmoud-alnasra --branch main
