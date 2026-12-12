# DevBoard UI

An offline-first, zero-build **Engineering Sprint & Focus Workspace** built with semantic HTML5, modern CSS (`light-dark()`, `:has()`, native `<dialog>` top-layer scroll containment), and modular ES JavaScript.

## Features

- **4-Column Sprint Board:** Drag-and-drop cards or move tasks via accessible arrow buttons across `Backlog`, `In Progress`, `Review`, and `Done`.
- **Built-in Focus Timer:** Switchable 25-minute focus / 5-minute break Pomodoro timer with `tabular-nums` display.
- **System & Manual Color Scheme:** Respects OS theme by default (`<meta name="color-scheme" content="light dark">` + CSS `light-dark()`) with FOUC prevention and an optional theme toggle.
- **Native Modal Dialog:** Uses `<dialog closedby="any">` + `showModal()` (with pointer-coordinate fallback for browsers without `closedby`) and backdrop scroll containment.
- **Keyboard Shortcuts & JSON Backup:** Press `/` to filter tasks, `n` to create a task, and export/import board snapshots as JSON.

## Quickstart

```bash
git clone https://github.com/shreyasrajsingh/devboard-ui.git
cd devboard-ui

# Run state store unit tests
npm test

# Serve locally
python3 -m http.server 8000
```

## License

[MIT](LICENSE)
