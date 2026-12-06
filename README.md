# Digital Detective by Abhinav

A free, browser-based educational project for basic image inspection and file integrity checks.

## Features
- Image file name, size, type, last modified date and dimensions
- Limited EXIF reading for common JPEG metadata fields
- SHA-256 fingerprint generation using the browser Web Crypto API
- Comparison of two files by SHA-256 hash
- Local browser processing; files are not sent to a server by this app

## Run locally
1. Download and extract the project folder.
2. Open `index.html` in a modern browser.
3. For SHA-256, use HTTPS or localhost because the Web Crypto API requires a secure context. The published GitHub Pages site uses HTTPS.

## Publish with GitHub Pages
1. Create a public GitHub repository named `digital-detective-by-abhinav`.
2. Upload `index.html`, `style.css`, `script.js`, and `README.md` to the repository root.
3. Open Settings → Pages.
4. Under Build and deployment, choose Deploy from a branch.
5. Choose `main` and `/ (root)`, then Save.
6. Wait for GitHub Pages to publish the site. The public URL will appear in the Pages settings.

## Important limitations
- EXIF support is intentionally limited to selected common JPEG tags. Metadata can be absent, incomplete, or altered.
- SHA-256 matching shows identical file contents; it does not prove authorship, origin, or authenticity.
- This is an educational inspection tool, not a certified forensic suite.
- The site does not upload or store selected files.
