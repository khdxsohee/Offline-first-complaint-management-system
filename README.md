# 📋 Offline-First Complaint Management System

> A lightweight, installable Progressive Web App (PWA) to register, track, and resolve complaints - **with or without internet**. Built with pure HTML, CSS, and vanilla JavaScript. No frameworks, no build step, no dependencies.

[![License: MIT](https://img.shields.io/github/license/khdxsohee/Offline-first-complaint-management-system)](LICENSE)
[![Stars](https://img.shields.io/github/stars/khdxsohee/Offline-first-complaint-management-system?style=social)](https://github.com/khdxsohee/Offline-first-complaint-management-system/stargazers)
[![Forks](https://img.shields.io/github/forks/khdxsohee/Offline-first-complaint-management-system?style=social)](https://github.com/khdxsohee/Offline-first-complaint-management-system/network/members)
[![Issues](https://img.shields.io/github/issues/khdxsohee/Offline-first-complaint-management-system)](https://github.com/khdxsohee/Offline-first-complaint-management-system/issues)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](https://github.com/khdxsohee/Offline-first-complaint-management-system/pulls)

**🌐 Live Demo:**  [Click Here](https://khdxsohee.web.app/projects/c-m-system/index.html)

---

## ✨ Features

- **📴 Fully offline** - every feature works without internet; data is stored on-device in **IndexedDB**
- **📝 Complaint lifecycle** - create, edit, delete, and move complaints through `Open → In Progress → Resolved → Closed`
- **🕓 Audit history** - every complaint keeps a timestamped log of status changes and updates
- **🏷️ Organize** - categories, priorities (`Low / Medium / High / Critical`), submitter, and location
- **🔎 Search, filter & sort** - instant client-side search with status/category/priority filters
- **📊 Live dashboard** - total, open, in-progress, and resolved counts at a glance
- **🔄 Background sync queue** - changes made offline are queued in an outbox and pushed automatically when you're back online (last-write-wins merge)
- **💾 Backup & restore** - one-click JSON export / import to move data between devices
- **📲 Installable PWA** - add to home screen / desktop, runs standalone
- **🌙 Automatic dark mode** - follows your system theme
- **⚡ Zero dependencies** - no npm, no bundler; optional sync server uses only Node.js built-ins

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| UI | HTML5, CSS3 (custom properties, grid, dark mode) |
| Logic | Vanilla JavaScript (ES2020+) |
| Offline storage | IndexedDB |
| Offline caching | Service Worker (precache + stale-while-revalidate) |
| App install | Web App Manifest |
| Optional sync server | Node.js `http` module (zero dependencies) |

## 📁 Project Structure

```
Offline-first-complaint-management-system/
├── index.html           # App UI (dashboard, list, modals)
├── style.css            # Styling + responsive layout + dark mode
├── app.js               # UI rendering & application logic
├── db.js                # IndexedDB layer (complaints, outbox, settings)
├── sync.js              # Outbox queue + push/pull server sync
├── service-worker.js    # Precaching & offline fallback
├── manifest.json        # PWA manifest (installable app)
├── complaints.json      # Demo seed data (first run only)
├── icons/
│   └── icon.svg         # App icon
├── server.js            # OPTIONAL: dev server + sync API (Node.js)
├── LICENSE              # MIT
└── README.md
```

## 🚀 Getting Started

> **Note:** Service workers require `http://localhost` or HTTPS. Opening `index.html` directly via `file://` will not enable offline caching.

### 1. Clone the repository

```bash
git clone https://github.com/khdxsohee/Offline-first-complaint-management-system.git
cd Offline-first-complaint-management-system
```

### 2. Run it - pick one option

**Option A - Local-only mode (no server needed)**

```bash
python3 -m http.server 8080
```

Open `http://localhost:8080`. Everything works; data stays on your device.

**Option B - With sync server (recommended, requires Node.js)**

```bash
node server.js
```

Open `http://localhost:8080`, then go to **⚙ Settings** and set the API base URL to:

```
http://localhost:8080/api
```

Server-side data is persisted to `server-data.json`. No `npm install` required.

### 3. Test the offline mode

1. Load the app once while online.
2. Turn off your network (DevTools → Network → **Offline**).
3. Add / edit / delete complaints - everything keeps working, and the badge shows queued changes.
4. Go back online - the outbox flushes automatically. ✅

## 🔄 How Offline Sync Works

```
User action ──► IndexedDB (instant, local)  ──►  Outbox queue
                                                   │
                                       online + API configured?
                                                   │
                              POST /sync each item ──► remove from queue
                                                   │
                              GET /complaints ──► merge (newest updatedAt wins)
```

- **Local mode (default):** no server configured - the app is 100% on-device.
- **Sync mode:** set an API base URL in Settings; queued changes push on reconnect, on startup, and every 60 seconds.

### Sync API contract (bring your own backend)

| Endpoint | Method | Body / Response |
|---|---|---|
| `{base}/sync` | `POST` | `{ op: "upsert" \| "delete", id, payload, at }` → return `2xx` on success |
| `{base}/complaints` | `GET` | JSON array of complaint objects |

Conflicts are resolved by the newest `updatedAt` timestamp (last-write-wins).

## 🌍 Deployment (GitHub Pages)

This app is fully static, so GitHub Pages is a perfect free host (HTTPS included, which service workers require):

1. Push all project files to the `main` branch.
2. Go to **Settings → Pages** in this repository.
3. Under **Build and deployment**, select **Deploy from a branch** → `main` → `/ (root)` → **Save**.
4. After a minute, your app is live at:
   `https://khdxsohee.github.io/Offline-first-complaint-management-system/`

> On GitHub Pages the app runs in **local mode** (the optional `server.js` needs Node.js and won't run there). Offline features, install, and export/import all work normally. To enable sync in production, host `server.js` (or your own backend) anywhere and set its URL in Settings.

## 🔐 Data & Privacy

- All data lives in your browser's IndexedDB - nothing leaves your device unless you configure a sync server.
- Clearing browser site data deletes local records - use **Export** regularly for backups.
- `server.js` is a demo server for development and is **not hardened for production** (no auth/rate limiting).

## 🗺️ Roadmap

- [ ] Photo attachments for complaints
- [ ] Multi-user roles (admin / staff / submitter) with authentication
- [ ] Push notifications on status changes
- [ ] CSV export & printable reports
- [ ] Production-ready backend (Express + database)

## 🤝 Contributing

Contributions are welcome!

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Commit your changes: `git commit -m "Add amazing feature"`
4. Push and open a Pull Request

Found a bug? [Open an issue](https://github.com/khdxsohee/Offline-first-complaint-management-system/issues).

## 📄 License

Distributed under the **MIT License** - see [LICENSE](LICENSE) for details.

## 👤 Author

**Khalid (Halcyonx)** - [@khdxsohee](https://github.com/khdxsohee)

⭐ If this project helped you, consider giving it a star!
