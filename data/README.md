# Editing the site

Each section of the home page reads one file in this folder. Add an entry, save, reload.

| File | Section |
| --- | --- |
| `profile.json` | "Currently" box, languages, tools |
| `projects.json` | Creations. `kind` is `hobby`, `github` or `side`; file order is page order |
| `lab.json` | Essays, newest date shown first |
| `jobs.json` | Experience |
| `education.json` | Education |
| `music.json` | Jukebox. A `note` shows only when filled in |

## Refreshing the jukebox

`music.json` is a fixed list. To refresh it from last.fm before publishing, set a free API key (<https://www.last.fm/api/account/create>) and run:

```powershell
$env:LASTFM_API_KEY = "your key"; python tools/update-music.py
```

## Essays

An essay entry:

```json
{ "date": "2027-01-15", "title": "Title", "summary": "One or two lines.", "tags": ["idea"], "url": "" }
```

To preview, serve the folder (`python -m http.server`). Opening `index.html` as a file cannot load the data.
