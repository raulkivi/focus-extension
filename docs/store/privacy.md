# Privacy statement for Focus

**Last changed:** 2026-12-24 · **Source:** https://github.com/raulkivi/focus-extension

Applies to version 0.2.0 and later builds from this repository.

Focus is a Chrome extension that filters the videos you see on `www.youtube.com`. It does this inside your browser. It has no
server and contains no analytics, advertising or tracking code. The developer receives no data from it.

While no topic is marked **Human-made only** (the default), the extension makes no network requests of its own. With the
switch on, it requests video pages from `www.youtube.com` and nothing else, as described under
[Human-made only topics](#human-made-only-topics).

## What it reads on the page

The extension runs only on `www.youtube.com`. While filtering is on, it reads:

- the title, channel name, channel handle, description snippet, video id and link type (video or Short) of the videos listed
  on the home page, in search results and beside a video, to decide whether each one matches your topics and channel lists;
- the path of the page address, to tell the home page, search results and video pages apart.

When you open the extension's popup on a video page, it also reads the name and handle of that video's channel, so the
popup can offer **Always show** and **Always hide**.

This text is used in memory and is not stored or sent over the network, with two exceptions:

- pressing **Always show** or **Always hide** saves that channel's name and handle to your list;
- for a **Human-made only** topic, video ids are sent to YouTube and stored on your device, as described below.

The extension marks the videos it hides and adds a small bar to the page. Like any change to a page, these are present
in the page that YouTube's own scripts run in. If you turn on video labels (off by default), each label shows the reason a
video stays or goes, so YouTube's scripts could also read the matching topic names.

## Human-made only topics

This switch is set per topic and is off by default. It hides a matching video that YouTube labels as made with AI.

- **When:** only for a listed video that matches a **Human-made only** topic, by keyword or through the optional on-device
  AI, while filtering is on for that page. Videos of channels you always show or always hide are not checked. A video whose
  answer is already stored is not requested again.
- **What is requested:** the video's watch page, `https://www.youtube.com/watch?v=<video id>`, with the header
  `Accept-Language: en`. At most two requests run at a time in a tab. Nothing is requested from any other site.
- **Cookies and referrer:** neither is sent, so the request does not carry your sign-in.
- **What YouTube sees:** the requested video, your browser's IP address and the usual request details, as for any page load.
  The request does not carry the address of the page it was made from.
- **What is read:** the extension searches the returned page for YouTube's AI label and keeps nothing else from it.
- **What is stored:** the video id, whether the video is labelled, and the day of the check, in `chrome.storage.local`. This
  stays on your device. It is not synced and not sent anywhere else.
- **How long:** at most 3,000 videos. A "labelled" answer is used for 90 days and a "not labelled" answer for 7 days.
  Older entries are dropped when the list is next saved. In versions after 0.2.1, the whole list is deleted when no topic is
  **Human-made only** any more.

## Optional on-device AI

This feature is off by default. If you turn it on, the extension passes the title and channel name of videos that match no
keyword, together with your topic names and keywords, to Chrome's built-in AI. The model runs on your computer; the
extension does not send this text to a server. The answers are kept in memory until the page is closed or reloaded.

Chrome, not the extension, downloads the model from Google, and only after you press **Download the model** if it is not
already there. Google's own terms and privacy policy apply to Chrome and its model.

## What it stores

- your topics: names, keywords, whether each is on, and whether each is **Human-made only**;
- your channel lists: channel names, optional handles, and whether each is always shown or always hidden;
- your settings: focus on or off, where to filter, pause length, when a current pause ends, and the focus bar, dim,
  label and AI switches;
- for **Human-made only** topics: the ids of checked videos, each with its answer and the day of the check.

It does not store your searches, your browsing history, which videos you watch, or anything about your account. The list of
checked videos holds only listed videos that matched a **Human-made only** topic.

## Where it is stored

Topics, channel lists and settings are saved with Chrome's `chrome.storage.sync`. If Chrome Sync is on, Chrome copies
them through your Google Account to your other signed-in browsers; Google handles that data under its own privacy policy.
If Chrome Sync is off, they stay in your browser profile on your device.

The list of checked videos is saved with `chrome.storage.local` and is never synced.

**Export backup** saves your topics and channel lists to a file on your device, only when you press it. **Import backup**
reads a file you choose. What you do with that file is up to you.

## Sharing and limited use

The data above is used only to filter videos and to show you your settings. It is not sold, not shared with third
parties (the watch page requests above go to YouTube, where the videos are listed), not used for advertising or credit decisions, and not read by the developer or anyone else on the developer's
behalf. The use of information by this extension complies with the Chrome Web Store User Data Policy, including the
Limited Use requirements.

## Removing your data

Delete topics and channels on the extension's options page at any time. The deletion syncs as well, if Chrome Sync is on.

To delete the list of checked videos, turn **Human-made only** off on every topic, or delete those topics (versions after
0.2.1). Removing the extension deletes it in every version.

## Changes and questions

If a new version handles data differently, this statement is updated with it. Questions and reports:
<https://github.com/raulkivi/focus-extension/issues>.
