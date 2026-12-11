# The app is a static site on GitHub Pages, and Projects are stored in a private GitHub repo

The app is one static single-page app, the Studio and the Player together, hosted on GitHub Pages from this public repository. There is no server of our own. Projects live in a separate private GitHub repository, the **data repo**, which the browser reads and writes directly through GitHub's REST API. A fine-grained personal access token limited to the data repo with Contents read/write proves the owner's identity, and every device uses the same kind of token. Someone who finds the app can neither see nor change a Project, because GitHub refuses every call to the data repo that lacks the token.

We considered these alternatives:

- **Our own server**: rejected because hosting must stay on GitHub Pages.
- **A secret gist**: rejected because anyone with its id can read it.
- **Browser storage only**: rejected because it can't share Projects between the phone and the desktop.
- **Google Drive**: rejected because browser-only apps get no refresh token, so the owner would sign in again roughly every hour.
- **Dropbox**: a sound runner-up with a real sign-in button, but it adds a second provider.
- **Firebase or Supabase**: rejected because their access rules become code we must write and test.

The private repo wins because everything stays in GitHub, there is no OAuth app to register, the token can reach only that one repo, and every save is a commit, which gives the data a full history for free.

## Consequences

- There is no server code. The build output is static files, deployed to GitHub Pages.
- Routing uses hash URLs (`#/play/<project-id>`), because GitHub Pages can't serve a single-page app's clean paths. A Player URL can be bookmarked.
- Every read and write of a Project goes through one storage module that calls GitHub's API. Nothing else in the app calls GitHub.
- The owner enters the token and the data repo's owner and name once per device. Both are kept in that browser's local storage, and nothing about the data repo is built into the app. See [Storage](../architecture/storage.md#each-device-connects-once-at-runtime). When GitHub rejects the token (missing, expired or revoked), the app asks for a new one, and this is handled in one place.
- The app shows nothing about Projects until a working token is present.
- Reads bypass the browser's HTTP cache. GitHub's API responses may be cached for up to about 60 seconds, and a cached read would hide a write that just happened.
- The token sits in local storage, so the page loads no third-party script besides YouTube's player API.
- There is no offline mode and no PWA install: playback needs YouTube's network anyway.
- Conventions that assume a server (a transport layer, API endpoints, backend modules, a database) don't apply to this project.
