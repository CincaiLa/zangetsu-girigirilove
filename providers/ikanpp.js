var SOURCE_ID = 'ikanpp';
var SITE = 'https://www.ikanpp.com';
var UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
  + '(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function getInfo() {
  return {
    name: 'iKanPP',
    lang: 'zh',
    baseUrl: SITE,
    logo: SITE + '/favicon.ico',
    type: 'anime',
    version: '1.0.4'
  };
}

function _abs(u) {
  if (!u) return null;
  var s = String(u).replace(/&amp;/g, '&').trim();
  if (!s || /^data:/i.test(s)) return null;
  if (/^https?:\/\//i.test(s)) return s;
  if (/^\/\//.test(s)) return 'https:' + s;
  return SITE.replace(/\/+$/, '') + '/' + s.replace(/^\/+/, '');
}

function _text(s) {
  return String(s || '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function _fetchText(url, headers) {
  return fetch(url, {
    headers: headers || { 'Referer': SITE + '/', 'User-Agent': UA }
  }).then(function (res) {
    if (!res) return '';
    if (typeof res === 'string') return res;
    if (typeof res.body === 'string') return res.body;
    if (typeof res.text === 'function') return res.text();
    if (typeof res.text === 'string') return res.text;
    return '';
  });
}

function _parseJsonSafe(text) {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch (e) {
    return null;
  }
}

function _parseTitleLinks(html) {
  var items = [];
  var seen = {};
  var re = /href=["'](\/title\/[^"'#?]+)["']/gi;
  var m;
  while ((m = re.exec(html)) !== null) {
    var href = m[1].replace(/&amp;/g, '&').trim();
    if (seen[href]) continue;

    var block = html.slice(Math.max(0, m.index - 400), Math.min(html.length, m.index + 600));
    var titleM = block.match(/alt=["']([^"']{1,80})["']/i)
      || block.match(/title=["']([^"']{1,80})["']/i);
    var title = _text(titleM ? titleM[1] : '');
    if (!title) {
      var slug = href.match(/\/title\/ik\d+[-_](.+)$/i);
      title = slug ? decodeURIComponent(slug[1]) : href;
    }

    var imgM = block.match(/(?:data-src|data-original|src)=["']([^"']+)["']/i);
    var cover = imgM ? _abs(imgM[1]) : null;
    if (cover && /logo|favicon|placeholder/i.test(cover)) cover = null;

    seen[href] = 1;
    items.push({
      id: href,
      title: title,
      url: _abs(href),
      cover: cover,
      coverHeaders: cover ? { Referer: SITE + '/', 'User-Agent': UA } : undefined,
      type: 'anime',
      sourceId: SOURCE_ID
    });
  }
  return items;
}

function getHome() {
  return _fetchText(SITE + '/').then(function (html) {
    var items = _parseTitleLinks(html);
    return items.length ? [{ title: '推荐更新', items: items }] : [];
  });
}

function getHomePage() { return []; }

function search(query) {
  var q = String(query || '').trim();
  if (!q) return [];
  return _fetchText(SITE + '/search?q=' + encodeURIComponent(q)).then(_parseTitleLinks);
}

function getDetail(url) {
  var pageUrl = _abs(url) || (SITE + '/title/ik802616-云初令');
  return _fetchText(pageUrl).then(function (html) {
    var h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    var title = _text(h1 ? h1[1] : '');
    if (!title || /iKanPP/i.test(title)) {
      var slug = pageUrl.match(/\/title\/ik\d+[-_](.+?)(?:[?#].*)?$/i);
      title = slug ? decodeURIComponent(slug[1]) : '未知片名';
    }
    var episodes = [];
    for (var i = 1; i <= 24; i++) {
      episodes.push({
        id: String(i),
        number: i,
        title: '第' + i + '集',
        url: pageUrl + '#s=1&ep=' + i
      });
    }
    return {
      id: pageUrl,
      title: title,
      url: pageUrl,
      cover: null,
      description: '',
      status: 'unknown',
      genres: [],
      studios: [],
      type: 'anime',
      sourceId: SOURCE_ID,
      episodes: episodes
    };
  });
}

function getEpisodes() { return []; }

function _extractM3u8(text) {
  var cleaned = String(text || '').replace(/\\\//g, '/').replace(/\\u002F/gi, '/');
  var m = cleaned.match(/(https?:\/\/[^\s"'<>\\]+\.m3u8[^\s"'<>\\]*)/i);
  return m && m[1] ? m[1] : '';
}

function getVideoSources(episodeUrl) {
  var raw = String(episodeUrl || '');
  var pageUrl = _abs(raw.split('#')[0]);
  if (!pageUrl) return [];

  var epMatch = raw.match(/ep=(\d+)/i);
  var ep = epMatch ? epMatch[1] : '1';
  var lineMatch = raw.match(/line=([^&]+)/i);
  var line = lineMatch ? lineMatch[1] : 'official%3Ac';

  return _fetchText(pageUrl).then(function (html) {
    var idMatch = html.match(/bytevod%3A[A-Za-z0-9_%-]+|bytevod:[A-Za-z0-9_%-]+/);
    if (idMatch) {
      var playId = encodeURIComponent(decodeURIComponent(idMatch[0]));
      var apiUrl = SITE + '/api/play?id=' + playId + '&ep=' + ep + '&line=' + line + '&exact=1';
      return _fetchText(apiUrl, {
        'Referer': pageUrl,
        'User-Agent': UA,
        'Accept': 'application/json,*/*'
      }).then(function (body) {
        var json = _parseJsonSafe(body);
        var stream = (json && json.url) ? String(json.url) : _extractM3u8(body);
        if (!stream) return [];
        return [{
          url: stream,
          quality: (json && json.line) ? String(json.line) : 'auto',
          container: (json && json.kind === 'hls') ? 'hls' : 'hls',
          headers: { Referer: SITE + '/', 'User-Agent': UA }
        }];
      });
    }

    var fallback = _extractM3u8(html);
    if (!fallback) return [];
    return [{
      url: fallback,
      quality: 'auto',
      container: 'hls',
      headers: { Referer: SITE + '/', 'User-Agent': UA }
    }];
  });
}
