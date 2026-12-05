# Home screen redesign

## User experience
- Rework the home screen into a familiar social-news feed with a post composer, horizontal top stories, and post-style news cards.
- Keep the Dooars Khabar brand, breaking-news updates, category selection, Go Live and assistant actions, search, and existing bottom navigation.
- Use a single-column mobile feed and a wider desktop layout with category navigation and a compact updates panel.
- Translate new interface labels in English, Bengali, Hindi, and Nepali.

## Access and verification
- Tighten profile, follower, and shared live-stream reads to signed-in users, matching the existing access requirement while keeping public news readable.
- Validate the existing social access tests, preview build, and the home screen at mobile and desktop sizes; confirm the updated database policies.

## Technical details
- Keep article and interaction data on the existing client-side query patterns; this request changes the home presentation rather than adding new publishing or monetization behavior.
- Use existing semantic color tokens, shadcn controls, and an additive database migration for the read-policy changes.
