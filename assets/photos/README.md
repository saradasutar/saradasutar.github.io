# Personal photographs

This folder holds photographs intentionally published on the Sarada Sutar website.

## Add a portrait

1. Prepare a photograph you own or are authorised to publish.
2. Crop it vertically (about 4:5) and save an optimised WebP file as `profile.webp`.
3. Keep the image reasonably small (ideally 150–350 KB) and at least 900 pixels on its longer edge.
4. Edit `gallery.json` and set the `profile` object:

```json
{
  "image": "assets/photos/profile.webp",
  "alt": "A clear, factual description of the photograph",
  "caption": "Optional short caption",
  "credit": "Optional photographer credit",
  "creditUrl": "https://example.com/credit"
}
```

The portrait will then replace the credited sample landscape image on the Home and About pages.

## Add travel photographs

Place optimised images in this folder and add entries to the `photos` array in `gallery.json`:

```json
{
  "image": "assets/photos/example-place.webp",
  "alt": "A factual description of what is visible",
  "title": "Short title",
  "caption": "A short memory or description",
  "location": "City or region (optional)",
  "year": "2026",
  "credit": "Optional photographer credit",
  "creditUrl": "https://example.com/credit"
}
```

The same collection appears on the About and Travel pages. The collection is hidden while it is empty. Use no more than 24 entries in the public gallery.

## Publishing and privacy

- Publish only images you own or have permission to share.
- Use accurate alt text; do not infer identities or sensitive traits.
- Remove GPS/EXIF location data before publishing, unless you intentionally want that information public.
- Avoid publishing private documents, screens, addresses, vehicle numbers or identifiable people without permission.
- Use descriptive filenames and optimised WebP images. The page loads gallery images lazily.
- The public gallery is a static JSON file; no login or Apps Script deployment is needed to update it.
