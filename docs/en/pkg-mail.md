---
docId: pkg-mail
lang: en
title: Emails
summary: Connect multiple IMAP accounts, assign mailboxes per tile, filter messages, and read sanitized email previews.
icon: ph-envelope-simple
category: packages
pkg: mail
order: 20
---

## Overview & Live Setup

The **Emails** package supports multiple named IMAP accounts (such as _Private_ and _Work_) that can be assigned individually to dashboard tiles:

1. **Add an IMAP Account**: Open **Settings → Packages → Emails**, click **Add Account**, and optionally pick a built-in mail provider preset.
2. **Credentials & Security**: Enter the IMAP host, port (default `993` for `TLS / SSL` or `143` for `STARTTLS`), username, and password or app-specific password. Passwords are stored exclusively server-side in the secret store.
3. **Test & Discover Folders**: Click **Test Connection** to verify authentication and TLS certificates and discover available folders (`INBOX`, `Sent`, `Archive`, etc.).

## Tile Options & Preview

- **Per-Tile Account & Folder**: Edit any `Email Folder` tile to select the target account, folder (with quick-picks from discovered folders), message limit, and default filter (**All** / **Unread**).
- **Quick Filter Toggle**: Cycle directly in the tile header between all recent messages and unread messages only.
- **Sanitized Preview Modal**: Clicking an email opens a safe preview dialog (scripts stripped, remote images blocked until explicitly requested) with attachment metadata and a **Mark as read / unread** button synced to the IMAP `\Seen` flag.
