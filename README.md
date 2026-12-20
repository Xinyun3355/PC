# PC Performance Monitor v2.0

## Build on GitHub
1. Create a new GitHub repository and upload the contents of this folder (not the folder itself).
2. Open the repository's Actions tab.
3. Select `Build Windows EXE` and click `Run workflow`, or push to `main`.
4. Download `PC-Performance-Monitor-v2-Windows` from the completed workflow's Artifacts section.

## Local development
Requires Node.js 22.
- `npm install`
- `npm start`
- `npm run build:win`

## Startup troubleshooting
- If Windows SmartScreen appears, verify that you downloaded the installer from your own GitHub Actions run before choosing whether to continue.
- If the app fails to start, check `%APPDATA%/pc-performance-monitor/monitor.log`.
- The app is built for Windows x64.
- GPU utilization and GPU temperature are not fabricated: availability depends on the graphics driver and hardware interface.
