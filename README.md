<div align="center">

<img src="docs/logo-full.png" alt="LinuXterm logo" width="220">

# LinuXterm: free open-source MobaXterm alternative for Linux

**SSH terminal, SFTP file browser and RDP remote desktop in one app, side by side, on Linux.**

[![License: MIT](https://img.shields.io/badge/license-MIT-03c04e)](LICENSE)
![Platform: Linux](https://img.shields.io/badge/platform-Linux-03c04e)
![Packages: deb and AppImage](https://img.shields.io/badge/packages-.deb%20%7C%20AppImage-03c04e)

[**Download**](https://github.com/vMawk/LinuXterm/releases/latest) · [Features](#what-you-get) ·
[Coming from MobaXterm](#coming-from-mobaxterm) · [Install](#install) · [FAQ](#faq) · [Credits](#credits)

<img src="docs/screenshots/session.png" alt="LinuXterm on Linux: SFTP file browser of a web server with an SSH terminal underneath, in one tab" width="100%">

</div>

## Why LinuXterm exists

I used MobaXterm on Windows for years. Double-click a server and you get a terminal, with the files of that server in
a panel beside it: drag a file in, edit a config, restart the service, done. When I moved my laptop to Linux, that
was the one tool I could not replace. MobaXterm only runs on Windows, and on Linux I ended up juggling a terminal,
a file manager with an `sftp://` bookmark and Remmina for the Windows machines.

LinuXterm puts that workflow back in one window, made for Linux:

- **Open a server and you get its files and a terminal**, in the same tab, already in the folder you are browsing.
- **Open a Windows PC and its remote desktop opens in a tab**, with an SFTP tab to the same computer beside it.
- **Click a server that is already open and you go to its tab**; duplicate the session when you really want a second
  one.

It is free, open source (MIT) and has no account, no telemetry and no ads.

## What you get

### SSH and SFTP side by side

A real file browser on top, an SSH terminal underneath, both on the same server. Drag and drop files from your file
manager, copy between two servers, edit permissions, compress and extract archives on the server, follow a transfer
queue that resumes, and keep a local folder in sync with the server. The terminal opens in the folder you are
looking at, with split panes, search, saved commands and session logs.

### Remote desktop (RDP) in a tab

Windows desktops (and Linux machines with xrdp) open inside the app, in their own tab, through FreeRDP 3. The desktop
follows the size of the window, the clipboard works both ways, and the keyboard goes to the remote PC while your
mouse is over it. Tick **Also open SFTP** and the files of that PC open in the tab beside it, with the same login, so
you can copy files to the machine you are looking at.

<img src="docs/screenshots/rdp-editor.png" alt="Adding an RDP server in LinuXterm, with the option to open SFTP to the same computer" width="100%">

### A built-in editor that knows your server

Double-click a file to edit it on the server: syntax colours, tabs, split view, and the encoding and line endings
kept as they were. For nginx, Apache and sshd configs the editor can test the config and reload the service for you.

<img src="docs/screenshots/editor.png" alt="Editing nginx.conf on the server with test and reload buttons" width="100%">

### Server tools

Health at a glance (CPU, RAM, load, disks, uptime), processes, `systemctl` services, cron jobs and systemd timers,
live logs, Docker containers, Kubernetes through the server's `kubectl`, databases (PostgreSQL, MySQL / MariaDB,
Redis), SSL certificates, SSH keys and SSH tunnels. **Quick actions** are scripts you save once and run on one server or
on every open server at the same time.

### More than SSH

The same file browser also speaks **FTP/FTPS**, **S3** and compatibles (AWS, Backblaze B2, Wasabi, Google Cloud
Storage…), **Azure** Blob and Files, **WebDAV**, **SMB** and **Dropbox, OneDrive and Google Drive**. Bastions (jump
hosts) and HTTP/SOCKS5 proxies are supported.

### Dark or light

<img src="docs/screenshots/session-light.png" alt="LinuXterm in the light theme" width="100%">

Dark, light or following your desktop, in 14 languages.

## Coming from MobaXterm

| In MobaXterm                                | In LinuXterm                                                                     |
| ------------------------------------------- | -------------------------------------------------------------------------------- |
| SSH session with the SFTP browser beside it | Open a server: SFTP browser on top, SSH terminal underneath                      |
| RDP session                                 | RDP in a tab (FreeRDP 3), with an SFTP tab to the same PC                        |
| Session list with folders                   | Server list with groups and favorites                                            |
| MultiExec                                   | Quick actions, run on every open server at once                                  |
| MobaTextEditor                              | Built-in editor, with test and reload for nginx, Apache and sshd                 |
| Tunnels (MobaSSHTunnel)                     | SSH tunnels and bastions                                                         |
| Saved passwords with a master password      | Passwords and keys encrypted with your Linux keyring (GNOME Keyring or KWallet) |

**Bring your sessions along.** Copy `MobaXterm.ini` from your Windows PC (in `%APPDATA%\MobaXterm` or
`Documents\MobaXterm`) and choose *Import → From a file*. SSH, SFTP and FTP sessions come over with their folders;
saved passwords too if you type MobaXterm's master password. LinuXterm also imports from FileZilla, PuTTY, WinSCP,
SecureCRT, Tabby, rclone and your `~/.ssh/config`.

**What it does not do (yet):** an X11 server (Linux already has one: use `ssh -X` from the terminal), serial
consoles, Telnet and VNC.

<img src="docs/screenshots/home.png" alt="LinuXterm start screen with the server list: SSH, RDP, S3 and FTP servers" width="100%">

## Install

Download the `.deb` (Ubuntu, Linux Mint, Debian, Pop!\_OS…) or the `.AppImage` (any distribution) from the
[latest release](https://github.com/vMawk/LinuXterm/releases/latest).

```bash
sudo apt install ./LinuXterm-*-linux-amd64.deb
```

For RDP, install FreeRDP 3 (the `.deb` recommends it already):

```bash
sudo apt install freerdp3-x11
```

The remote desktop opens inside a tab on an X11 session (it needs `python3-xlib`, installed on most desktops). On
Wayland, or with *Full screen* on, it opens in its own window.

## Security and privacy

- **No telemetry, no account.** LinuXterm only connects to the servers you add, and to GitHub to check for updates.
- **Passwords and keys** are encrypted with your Linux keyring (GNOME Keyring or KWallet) and never reach the window's
  code. Without a keyring, LinuXterm does not save passwords at all rather than keep them readable.
- **Other programs are left alone**: the server lists of FileZilla, PuTTY and the others are only read when you choose
  to import from them.
- **SSH host keys** are trusted on first use and checked on every connection after; a changed key is refused.
- **RDP passwords** go to FreeRDP through stdin, never on the command line where other users could read them, and
  sharing the clipboard with a remote desktop can be turned off per server.
- **Electron hardening:** sandboxed window, context isolation, a strict content security policy, no navigation and no
  new windows.

Found a security issue? Please report it privately, see [SECURITY.md](SECURITY.md).

## FAQ

**Is there a MobaXterm for Linux?** MobaXterm itself only runs on Windows (or under Wine, with its limits).
LinuXterm is a native Linux app built around the same idea: terminal, SFTP and RDP for a server in one place.

**Is LinuXterm free?** Yes, free and open source under the MIT license, with no paid tier.

**Which distributions does it run on?** Any 64-bit Linux: the `.deb` for Ubuntu, Linux Mint and Debian, the
`.AppImage` for the others. It is developed and tested on Linux Mint (Cinnamon, X11).

**Can I use SSH keys and a jump host?** Yes: password, private key (with passphrase) or the SSH agent, and bastions
with a route test.

## Build from source

```bash
npm ci
npm run check        # formatting, lint, types and unit tests
npm run dist:linux   # dist/LinuXterm-<version>-linux-x86_64.AppImage and .deb
```

## Release notes

### 1.0.2

- Fixed: copying from the terminal now works the Linux way. **Ctrl+Shift+C** (or Ctrl+Insert) copies the selection, selecting text with the mouse copies it right away and a **right-click pastes**, as in MobaXterm and PuTTY. Ctrl+C still stops the running program.

### 1.0.1

- Fixed: the app icon now shows in the application menu and the taskbar on Linux (it was only installed at 1024 × 1024).

### 1.0.0

- **LinuXterm 1.0**: SSH terminal, SFTP explorer and server tools in one window.
- **RDP in a tab**: remote desktops open inside the window through FreeRDP 3, following its size; the password goes
  through stdin, never on the command line.
- **SFTP beside RDP**: opening a remote desktop also opens an SFTP tab to the same computer, with the same login.
- **Files and terminal together**: opening a server shows its files and an SSH terminal at once.
- **One tab per server**: clicking a server that is already open brings its tab forward; **Duplicate session** opens a
  second one.
- **New look**: square shapes, dark grey panels split by thin lines, one green accent; dark, light and system themes.

## Credits

LinuXterm is built on [**Cyberdog**](https://github.com/pickywawa/cyberdog) by
[pickywawa](https://github.com/pickywawa), a free and open-source SSH, SFTP and cloud storage client released under
the MIT license. The file explorer, terminal, server tools and most of what makes this app useful come from that
project: thank you. LinuXterm adds RDP with SFTP beside it, the session behaviour described above and its own look,
and focuses on Linux.

LinuXterm is an independent project and is not affiliated with or endorsed by MobaXterm or Mobatek. MobaXterm is a
trademark of its owner, named here only to describe what LinuXterm can replace.

## License

MIT, see [LICENSE](LICENSE).
