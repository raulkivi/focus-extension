# Privacy statement for Focus

Last updated: 2026-12-23. Applies to version 0.1.0.

Focus is a Chrome extension that filters the videos you see on `www.youtube.com`. It does this inside your browser. The extension makes
no network requests of its own, has no server, and contains no analytics, advertising or tracking code. The developer
receives no data from it.

## What it reads on the page

The extension runs only on `www.youtube.com`. While filtering is on, it reads:

- the title, channel name, channel handle, description snippet and link type (video or Short) of the videos listed on
  the home page, in search results and beside a video, to decide whether each one matches your topics and channel lists;
- the path of the page address, to tell the home page, search results and video pages apart.

When you open the extension's popup on a video page, it also reads the name and handle of that video's channel, so the
popup can offer **Always show** and **Always hide**.

This text is used in memory and is not stored or sent over the network. The one exception is a channel you choose yourself:
pressing **Always show** or **Always hide** saves that channel's name and handle to your list.

The extension marks the videos it hides and adds a small bar to the page. Like any change to a page, these are present
in the page that YouTube's own scripts run in. If you turn on video labels (off by default), each label shows the reason a
video stays or goes, so YouTube's scripts could also read the matching topic names.

## Optional on-device AI

This feature is off by default. If you turn it on, the extension passes the title and channel name of videos that match no
keyword, together with your topic names and keywords, to Chrome's built-in AI. The model runs on your computer; the
extension does not send this text to a server. The answers are kept in memory until the page is closed or reloaded.

Chrome, not the extension, downloads the model from Google, and only after you press **Download the model** if it is not
already there. Google's own terms and privacy policy apply to Chrome and its model.

## What it stores

- your topics: names, keywords, and whether each is on;
- your channel lists: channel names, optional handles, and whether each is always shown or always hidden;
- your settings: focus on or off, where to filter, pause length, when a current pause ends, and the focus bar, dim,
  label and AI switches.

It does not store the videos you see or watch, your searches, your browsing history, or anything about your account.

## Where it is stored

Topics, channel lists and settings are saved with Chrome's `chrome.storage.sync`. If Chrome Sync is on, Chrome copies
them through your Google Account to your other signed-in browsers; Google handles that data under its own privacy policy.
If Chrome Sync is off, they stay in your browser profile on your device.

**Export backup** saves your topics and channel lists to a file on your device, only when you press it. **Import backup**
reads a file you choose. What you do with that file is up to you.

## Sharing and limited use

The data above is used only to filter videos and to show you your settings. It is not sold, not shared with third
parties, not used for advertising or credit decisions, and not read by the developer or anyone else on the developer's
behalf. The use of information by this extension complies with the Chrome Web Store User Data Policy, including the
Limited Use requirements.

## Removing your data

Delete topics and channels on the extension's options page at any time. The deletion syncs as well, if Chrome Sync is on.

## Changes and questions

If a new version handles data differently, this statement is updated with it. Questions and reports:
<https://github.com/raulkivi/focus-extension/issues>.
