# Updating the public Milestones timeline

The About page reads public entries from `assets/data/milestones.json`.
The timeline is automatically hidden when the file has no valid entries, so no placeholder is shown to visitors.

## Add a milestone

Add an object inside the `milestones` array. Use only details you are comfortable publishing publicly.

```json
{
  "date": "2026-12-31",
  "category": "Digital project",
  "title": "Project milestone title",
  "description": "A brief, factual description of what was completed and why it matters.",
  "url": "https://example.com/project",
  "urlLabel": "View project",
  "image": "./assets/milestones/project-image.webp",
  "imageAlt": "A concise description of the image",
  "imageWidth": 1200,
  "imageHeight": 800
}
```

Required fields: `date`, `title`, and `description`.

Optional fields: `category`, `url`, `urlLabel`, `image`, `imageAlt`, `imageWidth`, and `imageHeight`.

- Dates may be a year (`2024`), year and month (`2024-08`), or full date (`2024-08-15`). The newest items appear first.
- Use an image only when it adds context. Store optimised WebP or JPEG files under `assets/milestones/`; an image requires meaningful `imageAlt` text.
- Use a project, article or other public URL only. Do not include confidential office records, private family details, personal contact information or anything not intended for a public website.
- Up to 40 valid entries are displayed. Invalid entries are safely ignored.
- Save the JSON file to GitHub. No HTML editing is needed; the About page reads the data automatically.

The site caches the last successfully loaded list locally for offline viewing. A successful online visit refreshes the cached list.
