'use strict';

/*
 * YouTube Channel Age Checker — app.js
 *
 * No API key is bundled in this repo. The visitor pastes their OWN free
 * YouTube Data API v3 key. The key is stored only in their browser
 * (localStorage) and is sent only to Google's YouTube API
 * (www.googleapis.com). It is never sent anywhere else.
 */

var API_BASE = 'https://www.googleapis.com/youtube/v3';
var LS_KEY = 'yt-age-checker-api-key';

/* ------------------------------------------------------------------ */
/* Age math: exact years / months / days between two dates.           */
/* ------------------------------------------------------------------ */
function calcAge(from, to) {
  var years = to.getFullYear() - from.getFullYear();
  var months = to.getMonth() - from.getMonth();
  var days = to.getDate() - from.getDate();

  if (days < 0) {
    months -= 1;
    // Days in the month before `to`.
    var prevMonth = new Date(to.getFullYear(), to.getMonth(), 0);
    days += prevMonth.getDate();
    if (days < 0) {
      // e.g. Jan 31 -> Mar 1: borrow a second month.
      months -= 1;
      var prevPrev = new Date(to.getFullYear(), to.getMonth() - 1, 0);
      days += prevPrev.getDate();
    }
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  return { years: years, months: months, days: days };
}

function totalDays(from, to) {
  return Math.floor((to.getTime() - from.getTime()) / 86400000);
}

function plural(n, word) {
  return n + ' ' + word + (n === 1 ? '' : 's');
}

function formatAge(a) {
  return plural(a.years, 'year') + ', ' +
         plural(a.months, 'month') + ', ' +
         plural(a.days, 'day');
}

function formatNumber(n) {
  var num = Number(n);
  if (!isFinite(num)) return String(n);
  return num.toLocaleString('en-US');
}

function formatDateLong(d) {
  return d.toLocaleDateString('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric'
  });
}

/* ------------------------------------------------------------------ */
/* Input parsing: URL / @handle / channel ID / video URL / plain text  */
/* ------------------------------------------------------------------ */
function parseChannelInput(raw) {
  if (!raw) return null;
  var text = String(raw).trim().replace(/\/+$/, '');
  if (!text) return null;

  // Full URLs.
  var urlMatch = text.match(/^https?:\/\/(?:www\.|m\.|music\.)?(youtube\.com|youtu\.be)\/?(.*)$/i);
  if (urlMatch) {
    var host = urlMatch[1].toLowerCase();
    var rest = urlMatch[2] || '';
    if (host === 'youtu.be') {
      var vid = rest.split(/[?&#]/)[0];
      if (vid) return { kind: 'video', value: vid };
      return null;
    }
    var path = rest.split(/[?&#]/)[0];
    var query = rest.indexOf('?') !== -1 ? rest.slice(rest.indexOf('?') + 1) : '';

    var channelId = path.match(/^channel\/(UC[A-Za-z0-9_-]{21,})$/);
    if (channelId) return { kind: 'id', value: channelId[1] };

    var handle = path.match(/^@([A-Za-z0-9._-]+)$/);
    if (handle) return { kind: 'handle', value: handle[1] };

    var custom = path.match(/^(?:c|user)\/([^/]+)$/);
    if (custom) return { kind: 'search', value: decodeURIComponent(custom[1]) };

    if (path === 'watch' || path === 'shorts' || path === 'live') {
      var v = query.match(/(?:^|&)v=([^&]+)/);
      if (v) return { kind: 'video', value: v[1] };
      return null;
    }
    if (path === '') return null;
    // Anything else (e.g. a bare path) — treat as a handle attempt.
    return { kind: 'handle', value: decodeURIComponent(path.replace(/^@/, '')) };
  }

  // @handle
  if (text.charAt(0) === '@') {
    return { kind: 'handle', value: text.slice(1) };
  }

  // Bare channel ID (starts with UC, 24 chars).
  if (/^UC[A-Za-z0-9_-]{22}$/.test(text)) {
    return { kind: 'id', value: text };
  }

  // Single word with no spaces — try it as a handle first.
  if (/^[A-Za-z0-9._-]+$/.test(text)) {
    return { kind: 'handle', value: text };
  }

  // Anything else — free-text channel search.
  return { kind: 'search', value: text };
}

/* ------------------------------------------------------------------ */
/* YouTube Data API v3                                                 */
/* ------------------------------------------------------------------ */
function apiUrl(path, params) {
  var qs = Object.keys(params).map(function (k) {
    return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]);
  }).join('&');
  return API_BASE + path + '?' + qs;
}

function friendlyApiError(status, body) {
  var msg = (body && body.error && body.error.message) || '';
  if (status === 400) {
    return 'That API key looks invalid, or the request was rejected. Double-check the key you pasted.';
  }
  if (status === 403) {
    if (/quota/i.test(msg)) {
      return 'The free daily YouTube API quota for this key is used up. Try again tomorrow, or use another key.';
    }
    return 'Access denied. Make sure the YouTube Data API v3 is enabled for this key in Google Cloud Console.';
  }
  return 'YouTube returned an error (' + status + '). ' + (msg || 'Please try again.');
}

async function fetchJson(url) {
  var res = await fetch(url);
  var body = null;
  try { body = await res.json(); } catch (e) { body = null; }
  if (!res.ok) throw new Error(friendlyApiError(res.status, body));
  return body;
}

async function getChannelById(id, apiKey) {
  var data = await fetchJson(apiUrl('/channels', {
    part: 'snippet,statistics', id: id, key: apiKey
  }));
  if (!data.items || data.items.length === 0) return null;
  return data.items[0];
}

async function getChannelByHandle(handle, apiKey) {
  // Try the handle directly first (1 quota unit).
  var data = await fetchJson(apiUrl('/channels', {
    part: 'snippet,statistics', forHandle: '@' + handle, key: apiKey
  }));
  if (data.items && data.items.length > 0) return data.items[0];

  // Fall back to a channel search (100 quota units).
  return await getChannelBySearch(handle, apiKey);
}

async function getChannelBySearch(query, apiKey) {
  var data = await fetchJson(apiUrl('/search', {
    part: 'snippet', q: query, type: 'channel', maxResults: 1, key: apiKey
  }));
  if (!data.items || data.items.length === 0) return null;
  var channelId = data.items[0].id && data.items[0].id.channelId;
  if (!channelId) return null;
  return await getChannelById(channelId, apiKey);
}

async function getChannelFromVideo(videoId, apiKey) {
  var data = await fetchJson(apiUrl('/videos', {
    part: 'snippet', id: videoId, key: apiKey
  }));
  if (!data.items || data.items.length === 0) return null;
  var channelId = data.items[0].snippet && data.items[0].snippet.channelId;
  if (!channelId) return null;
  return await getChannelById(channelId, apiKey);
}

async function resolveChannel(parsed, apiKey) {
  if (parsed.kind === 'id') return await getChannelById(parsed.value, apiKey);
  if (parsed.kind === 'handle') return await getChannelByHandle(parsed.value, apiKey);
  if (parsed.kind === 'search') return await getChannelBySearch(parsed.value, apiKey);
  if (parsed.kind === 'video') return await getChannelFromVideo(parsed.value, apiKey);
  return null;
}

/* ------------------------------------------------------------------ */
/* Page wiring (browser only)                                          */
/* ------------------------------------------------------------------ */
if (typeof document !== 'undefined') {
  var $ = function (id) { return document.getElementById(id); };

  var channelInput = $('channelInput');
  var apiKeyInput = $('apiKey');
  var rememberKey = $('rememberKey');
  var checkBtn = $('checkBtn');
  var resultBox = $('result');
  var errorBox = $('errorBox');
  var errorText = $('errorText');
  var forgetBtn = $('forgetKey');

  // Restore a saved key (browser only, never leaves the device).
  try {
    var savedKey = window.localStorage.getItem(LS_KEY);
    if (savedKey) apiKeyInput.value = savedKey;
  } catch (e) { /* private mode — ignore */ }

  function showError(msg) {
    resultBox.hidden = true;
    errorText.textContent = msg;
    errorBox.hidden = false;
  }

  function showResult(ch) {
    errorBox.hidden = true;
    var joined = new Date(ch.snippet.publishedAt);
    var now = new Date();
    var age = calcAge(joined, now);

    $('avatar').src = (ch.snippet.thumbnails &&
      (ch.snippet.thumbnails.medium || ch.snippet.thumbnails.default) || {}).url || '';
    $('avatar').alt = ch.snippet.title + ' avatar';
    $('channelName').textContent = ch.snippet.title;
    $('channelHandle').textContent = ch.snippet.customUrl || ('ID: ' + ch.id);
    $('joinedDate').textContent = formatDateLong(joined);
    $('ageBig').textContent = formatAge(age);
    $('daysOld').textContent = formatNumber(totalDays(joined, now)) + ' days old in total';
    $('subCount').textContent = ch.statistics.hiddenSubscriberCount
      ? 'Hidden by owner'
      : formatNumber(ch.statistics.subscriberCount) + ' subscribers';
    $('videoCount').textContent = formatNumber(ch.statistics.videoCount) + ' videos';
    resultBox.hidden = false;
  }

  async function onCheck() {
    var input = channelInput.value.trim();
    var apiKey = apiKeyInput.value.trim();

    if (!input) { showError('Paste a channel link, @handle, or channel ID first.'); return; }
    if (!apiKey) {
      showError('Add your free YouTube API key first — open "How to get a free API key" below, it takes about 2 minutes.');
      return;
    }
    var parsed = parseChannelInput(input);
    if (!parsed) {
      showError('That does not look like a YouTube channel link, handle, or ID. Try a link like youtube.com/@ChannelName.');
      return;
    }

    checkBtn.disabled = true;
    checkBtn.textContent = 'Checking…';
    errorBox.hidden = true;
    resultBox.hidden = true;

    try {
      var channel = await resolveChannel(parsed, apiKey);
      if (!channel) {
        showError('Channel not found. Check the link or handle and try again — or use the search box with the channel name.');
        return;
      }
      try {
        if (rememberKey.checked) window.localStorage.setItem(LS_KEY, apiKey);
        else window.localStorage.removeItem(LS_KEY);
      } catch (e) { /* private mode — ignore */ }
      showResult(channel);
    } catch (err) {
      showError(err && err.message ? err.message : 'Something went wrong. Please try again.');
    } finally {
      checkBtn.disabled = false;
      checkBtn.textContent = 'Check Age';
    }
  }

  checkBtn.addEventListener('click', onCheck);
  channelInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); onCheck(); }
  });
  apiKeyInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); onCheck(); }
  });
  forgetBtn.addEventListener('click', function () {
    try { window.localStorage.removeItem(LS_KEY); } catch (e) { /* ignore */ }
    apiKeyInput.value = '';
    apiKeyInput.focus();
  });
}

/* Exported for node-based tests (node --check + unit tests). */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    calcAge: calcAge,
    totalDays: totalDays,
    formatAge: formatAge,
    formatNumber: formatNumber,
    parseChannelInput: parseChannelInput
  };
}
