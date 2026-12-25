# Nearer mobile · Phase 1

From this directory with Node 22:

```sh
npm ci
npm start
npm run typecheck
npm test
npx expo export --platform web
```

Use Expo Go for the native preview or `npm run web` for local browser testing. When hosting the static web export, serve `index.html` for client routes such as `/check-this` and `/onboarding`.

The preview uses a synthetic family. Role selection is not authentication; scope and consent are kept in memory and reset when the app reloads. Invitation links are previews only, weather and time are fixtures, and the voice postcard is demo text read by the device. Check This processes pasted messages and transcripts locally, does not persist or send them, and never returns a safe verdict. Route badges identify planned routes, not called providers. Protector delivery and acknowledgement are simulated; no audio or photo is collected from children.
