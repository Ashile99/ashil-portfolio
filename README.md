# Ashil Edakkodan — Design Portfolio

## Publish on GitHub Pages

1. Extract the ZIP on your computer.
2. Upload the extracted files and the entire `assets` folder to the top level of your GitHub repository. You should see `index.html` on the repository's main page.
3. Commit the files to `main` (or your chosen branch).
4. Open **Settings → Pages**, choose **Deploy from a branch**, select that branch and **/(root)**, then save.
5. When deployment finishes, open the site link shown under **Settings → Pages**.

## Preview on your computer

In the extracted folder, run `python -m http.server 8000`, then open <http://localhost:8000>. The site loads project data over HTTP.

## Edit the portfolio

- `index.html` contains the introduction, dock, navigation, and page templates.
- `projects.json` contains the project descriptions, credits, and Behance links.
- `style.css` controls the layout, themes, dock, cursor, and transitions.
- `app.js` handles previews, project navigation, and sound preferences.
- `sound-effects.js` generates the interface sounds.
- `assets/` contains project artwork, icons, the portrait, audio, and fonts with their license files.
