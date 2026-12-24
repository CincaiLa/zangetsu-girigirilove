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
    version: '1.0.7'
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

function _fetchRaw(url) {
  return fetch(url, {
    headers: {
      'Referer': SITE + '/',
      'User-Agent': UA,
      'Accept': 'text/html,application/json,*/*'
    }
  }).then(function (res) {
    if (!res) return { status: 0, text: '' };
    if (typeof res === 'string') return { status: 200, text: res };
    var status = res.status || 200;
    if (typeof res.body === 'string') return { status: status, text: res.body };
    if (typeof res.text === 'string') return { status: status, text: res.text };
    if (typeof res.text === 'function') {
      return res.text().then(function (t) { return { status: status, text: t || '' }; });
    }
    return { status: status, text: '' };
  });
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
  return _fetchRaw(SITE + '/').then(function (r) {
    var html = r.text || '';
    var items = _parseTitleLinks(html);
    if (items.length) {
      return [{ title: '推荐更新', items: items }];
    }
    var snippet = _text(html.slice(0, 120)) || 'empty';
    return [{
      title: '调试: status=' + r.status + ' len=' + html.length,
      items: [{
        id: '/title/ik802616-云初令',
        title: snippet,
        url: SITE + '/title/ik802616-云初令',
        cover: null,
        type: 'anime',
        sourceId: SOURCE_ID
      }]
    }];
  }).catch(function (err) {
    return [{
      title: 'fetch报错',
      items: [{
        id: '/title/ik802616-云初令',
        title: String(err && err.message ? err.message : err),
        url: SITE + '/title/ik802616-云初令',
        cover: null,
        type: 'anime',
        sourceId: SOURCE_ID
      }]
    }];
  });
}

function getHomePage() { return []; }

function search(query) {
  var q = String(query || '').trim();
  if (!q) return [];
  return _fetchRaw(SITE + '/search?q=' + encodeURIComponent(q)).then(function (r) {
    return _parseTitleLinks(r.text || '');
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

function _pickBestLine(lines) {
  if (!Array.isArray(lines) || !lines.length) return null;
  var order = ['feifan', 'modu', 'liangzi', 'suoni', 'baofeng', 'ikun', 'guangsu', 'xinlang', 'wujin', 'zuida', 'youku', 'zy360'];
  for (var i = 0; i < order.length; i++) {
    for (var j = 0; j < lines.length; j++) {
      var l = lines[j];
      if (l && l.sourceId === order[i] && Array.isArray(l.episodes) && l.episodes.length) return l;
    }
  }
  for (var k = 0; k < lines.length; k++) {
    if (lines[k] && Array.isArray(lines[k].episodes) && lines[k].episodes.length) return lines[k];
  }
  return null;
}

function getDetail(url) {
  var pageUrl = _abs(url) || (SITE + '/title/ik802616-云初令');
  var titleId = _extractTitleId(pageUrl);
  return Promise.all([
    _fetchRaw(pageUrl),
    titleId ? _fetchRaw(SITE + '/api/lines?title=' + encodeURIComponent(titleId)) : Promise.resolve({ text: '' })
  ]).then(function (pair) {
    var html = pair[0].text || '';
    var linesJson = _parseJson(pair[1].text || '');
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
    var slug = pageUrl.match(/\/title\/ik\d+[-_](.+?)(?:[?#].*)?$/i);
    var title = slug ? decodeURIComponent(slug[1]) : (titleId || '云初令');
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
    return [{ url: target, quality: 'auto', container: 'hls', headers: { Referer: SITE + '/', 'User-Agent': UA } }];
  }
  var apiUrl = _abs(target);
  if (!apiUrl) return [];
  return _fetchRaw(apiUrl).then(function (r) {
    var json = _parseJson(r.text || '');
    if (!json || !json.url) return [];
    return [{
      url: String(json.url),
      quality: json.line ? String(json.line) : 'auto',
      container: 'hls',
      headers: { Referer: SITE + '/', 'User-Agent': UA }
    }];
  });
}
