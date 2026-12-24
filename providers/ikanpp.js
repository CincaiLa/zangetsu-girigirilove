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
    version: '1.0.6'
  };
}

function _abs(u) {
  if (!u) return null;
  var s = String(u).replace(/&amp;/g, '&').trim();
  if (!s || /^data:/i.test(s)) return null;
  if (typeof absUrl === 'function') {
    try {
      var r = absUrl(SITE, s);
      if (r) return r;
    } catch (e) {}
  }
  if (/^https?:\/\//i.test(s)) return s;
  if (/^\/\//.test(s)) return 'https:' + s;
  return SITE.replace(/\/+$/, '') + '/' + s.replace(/^\/+/, '');
}

function _text(s) {
  var raw = String(s || '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]*>/g, ' ');
  if (typeof htmlText === 'function') {
    try {
      return htmlText(raw).replace(/\s+/g, ' ').trim();
    } catch (e) {}
  }
  return raw.replace(/\s+/g, ' ').trim();
}

function _fetchText(url, headers) {
  return fetch(url, {
    headers: headers || {
      'Referer': SITE + '/',
      'User-Agent': UA,
      'Accept': 'text/html,application/json,*/*'
    }
  }).then(function (res) {
    if (!res) return '';
    if (typeof res === 'string') return res;
    if (typeof res.body === 'string') return res.body;
    if (typeof res.text === 'function') return res.text();
    if (typeof res.text === 'string') return res.text;
    return '';
  }).catch(function () {
    return '';
  });
}

function _parseJson(text) {
  if (!text) return null;
  try { return JSON.parse(text); } catch (e) { return null; }
}

function _extractTitleId(urlOrId) {
  var m = String(urlOrId || '').match(/(ik\d+)/i);
  return m ? m[1] : '';
}

function _parseTitleLinks(html) {
  var items = [];
  var seen = {};
  var re = /<a[^>]+href=["'](\/title\/[^"'#?]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  var m;
  while ((m = re.exec(html)) !== null) {
    var href = m[1].replace(/&amp;/g, '&').trim();
    if (seen[href]) continue;

    var block = html.slice(Math.max(0, m.index - 500), Math.min(html.length, m.index + m[0].length + 700));
    var titleM = block.match(/alt=["']([^"']{1,80})["']/i)
      || m[0].match(/title=["']([^"']{1,80})["']/i);
    var title = _text(titleM ? titleM[1] : m[2]);
    if (!title || title.length > 80) continue;
    if (/^(立即播放|播放|详情|查看更多|搜索|首页)$/i.test(title)) continue;

    var imgM = block.match(/(?:data-src|data-original|data-lazy-src|src)=["']([^"']+)["']/i);
    var cover = imgM ? _abs(imgM[1]) : null;
    if (cover && /logo|favicon|placeholder|blank\.gif/i.test(cover)) cover = null;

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

function _pickBestLine(lines) {
  if (!Array.isArray(lines) || !lines.length) return null;
  var preferredOrder = ['feifan', 'modu', 'liangzi', 'suoni', 'baofeng', 'ikun', 'guangsu', 'xinlang', 'wujin', 'zuida', 'youku', 'zy360'];
  for (var i = 0; i < preferredOrder.length; i++) {
    for (var j = 0; j < lines.length; j++) {
      var l = lines[j];
      if (l && l.sourceId === preferredOrder[i] && Array.isArray(l.episodes) && l.episodes.length) {
        return l;
      }
    }
  }
  for (var k = 0; k < lines.length; k++) {
    if (lines[k] && Array.isArray(lines[k].episodes) && lines[k].episodes.length) {
      return lines[k];
    }
  }
  return null;
}

function getDetail(url) {
  var pageUrl = _abs(url) || (SITE + '/title/ik802616-云初令');
  var titleId = _extractTitleId(pageUrl);

  return Promise.all([
    _fetchText(pageUrl),
    titleId ? _fetchText(SITE + '/api/lines?title=' + encodeURIComponent(titleId)) : Promise.resolve('')
  ]).then(function (pair) {
    var html = pair[0];
    var linesJson = _parseJson(pair[1]);

    var h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    var title = _text(h1 ? h1[1] : '');
    if (!title || /iKanPP/i.test(title)) {
      var slug = pageUrl.match(/\/title\/ik\d+[-_](.+?)(?:[?#].*)?$/i);
      title = slug ? decodeURIComponent(slug[1]) : (titleId || '未知片名');
    }

    var line = _pickBestLine(linesJson && linesJson.lines);
    var episodes = [];
    if (line && Array.isArray(line.episodes)) {
      for (var i = 0; i < line.episodes.length; i++) {
        var ep = line.episodes[i];
        var epUrl = _abs(ep && ep.url) || '';
        if (!epUrl) continue;
        episodes.push({
          id: String(i + 1),
          number: i + 1,
          title: (ep && ep.name) ? String(ep.name) : ('第' + (i + 1) + '集'),
          url: epUrl
        });
      }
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

function getVideoSources(episodeUrl) {
  var target = String(episodeUrl || '').trim();
  if (!target) return [];

  if (/\.m3u8(\?|$)/i.test(target)) {
    return [{
      url: target,
      quality: 'auto',
      container: 'hls',
      headers: { Referer: SITE + '/', 'User-Agent': UA }
    }];
  }

  var apiUrl = _abs(target);
  if (!apiUrl) return [];

  return _fetchText(apiUrl, {
    'Referer': SITE + '/',
    'User-Agent': UA,
    'Accept': 'application/json,*/*'
  }).then(function (body) {
    var json = _parseJson(body);
    if (!json || !json.url) return [];
    return [{
      url: String(json.url),
      quality: json.line ? String(json.line) : 'auto',
      container: 'hls',
      headers: { Referer: SITE + '/', 'User-Agent': UA }
    }];
  });
}
