var SOURCE_ID = 'ikanpp';
var SITE = 'https://www.ikanpp.com';

function getInfo() {
  return {
    name: 'iKanPP',
    lang: 'zh',
    baseUrl: SITE,
    logo: SITE + '/favicon.ico',
    type: 'anime',
    version: '1.0.9'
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

function _tryFetch(url, headersList, idx) {
  var hdr = headersList[idx] || {};
  return fetch(url, { headers: hdr }).then(function (res) {
    if (!res) return { status: 0, text: '' };
    if (typeof res === 'string') return { status: 200, text: res };
    var status = res.status || 200;
    var textPromise;
    if (typeof res.body === 'string') {
      textPromise = Promise.resolve(res.body);
    } else if (typeof res.text === 'string') {
      textPromise = Promise.resolve(res.text);
    } else if (typeof res.text === 'function') {
      textPromise = res.text();
    } else {
      textPromise = Promise.resolve('');
    }
    return textPromise.then(function (t) {
      var out = { status: status, text: t || '' };
      if (status === 200 && out.text.length > 0) return out;
      if (idx + 1 < headersList.length) {
        return _tryFetch(url, headersList, idx + 1);
      }
      return out;
    });
  }).catch(function (err) {
    if (idx + 1 < headersList.length) {
      return _tryFetch(url, headersList, idx + 1);
    }
    throw err;
  });
}

function _fetchRaw(url) {
  var headersList = [
    {},
    {
      'Referer': SITE + '/',
      'User-Agent': 'Mozilla/5.0'
    },
    {
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'zh-CN,zh;q=0.9'
    }
  ];
  return _tryFetch(url, headersList, 0);
}

function _parseJson(text) {
  if (!text) return null;
  try { return JSON.parse(text); } catch (e) { return null; }
}

function _extractTitleId(urlOrId) {
  var m = String(urlOrId || '').match(/(ik\d+)/i);
  return m ? m[1] : '';
}

function _titleFromSlug(urlOrHref) {
  var m = String(urlOrHref || '').match(/\/title\/ik\d+[-_](.+?)(?:[?#].*)?$/i);
  if (!m || !m[1]) return '';
  try {
    return decodeURIComponent(m[1]).replace(/[-_]+/g, ' ').trim();
  } catch (e) {
    return m[1].trim();
  }
}

function _cleanTitle(raw) {
  var t = _text(raw || '');
  if (!t) return '';
  t = t
    .replace(/\s*[—–\-|｜]\s*iKanPP.*$/i, '')
    .replace(/^iKanPP\s*[—–\-|｜]\s*/i, '')
    .replace(/\(\d{4}\)\s*全?\d+集.*$/i, '')
    .trim();
  if (/爱看片片|海外华人影视聚合/i.test(t)) return '';
  return t;
}

function _extractCover(block) {
  var patterns = [
    /<img[^>]+class=["'][^"']*ik-card-img[^"']*["'][^>]*src=["']([^"']+)["']/i,
    /property=["']og:image["'][^>]*content=["']([^"']+)["']/i,
    /content=["']([^"']+)["'][^>]*property=["']og:image["']/i,
    /data-src=["']([^"']+)["']/i,
    /data-original=["']([^"']+)["']/i,
    /data-lazy-src=["']([^"']+)["']/i,
    /<img[^>]+src=["']([^"']+)["']/i,
    /srcset=["']([^"'\s,]+)/i,
    /background-image\s*:\s*url\(["']?([^"')]+)["']?\)/i
  ];
  for (var i = 0; i < patterns.length; i++) {
    var m = block.match(patterns[i]);
    if (m && m[1]) {
      var u = _abs(m[1]);
      if (u && !/favicon|logo|placeholder|blank\.gif/i.test(u)) return u;
    }
  }
  return null;
}

function _parseTitleLinks(html) {
  var items = [];
  var seen = {};
  var re = /href=["'](\/title\/[^"'#?]+)["']/gi;
  var m;
  while ((m = re.exec(html)) !== null) {
    var href = m[1].replace(/&amp;/g, '&').trim();
    if (seen[href]) continue;

    var start = Math.max(0, m.index - 900);
    var end = Math.min(html.length, m.index + 1200);
    var block = html.slice(start, end);

    var titleM = block.match(/<img[^>]+alt=["']([^"']{1,80})["']/i)
      || block.match(/aria-label=["']查看\s*([^"']{1,80})\s*详情["']/i)
      || block.match(/title=["']([^"']{1,80})["']/i);
    var title = _cleanTitle(titleM ? titleM[1] : '');
    if (!title || /^(立即播放|播放|详情|查看更多|搜索|首页)$/i.test(title) || title.length > 80) {
      title = _titleFromSlug(href) || href;
    }

    var cover = _extractCover(block);
    seen[href] = 1;
    items.push({
      id: href,
      title: title,
      url: _abs(href),
      cover: cover,
      coverHeaders: cover ? { 'Referer': '', 'Referrer-Policy': 'no-referrer' } : undefined,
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
    return _fetchRaw(SITE + '/api/lines?title=ik802616').then(function (apiRes) {
      var snippet = _text(html.slice(0, 100)) || 'empty';
      return [{
        title: '调试: home=' + r.status + '(' + html.length + ') api=' + apiRes.status + '(' + (apiRes.text || '').length + ')',
        items: [{
          id: '/title/ik802616-云初令',
          title: snippet,
          url: SITE + '/title/ik802616-云初令',
          cover: null,
          type: 'anime',
          sourceId: SOURCE_ID
        }]
      }];
    });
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

function getHomePage(rowId, page, opts) {
  return [];
}

function search(query, page, opts) {
  var q = String(query || '').trim();
  if (!q) return [];
  var p = (page && page > 0) ? parseInt(page, 10) : 1;
  var url = SITE + '/search?q=' + encodeURIComponent(q) + (p > 1 ? '&page=' + p : '');
  return _fetchRaw(url).then(function (r) {
    return _parseTitleLinks(r.text || '');
  });
}

function _pickBestLine(lines) {
  if (!Array.isArray(lines) || !lines.length) return null;
  var order = ['feifan', 'modu', 'liangzi', 'suoni', 'baofeng', 'ikun', 'guangsu', 'xinlang', 'wujin', 'zuida', 'youku', 'zy360'];
  for (var i = 0; i < order.length; i++) {
    for (var j = 0; j < lines.length; j++) {
      var l = lines[j];
      if (l && l.sourceId === order[i] && Array.isArray(l.episodes) && l.episodes.length) {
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
    _fetchRaw(pageUrl).catch(function () { return { status: 0, text: '' }; }),
    titleId
      ? _fetchRaw(SITE + '/api/lines?title=' + encodeURIComponent(titleId)).catch(function () { return { status: 0, text: '' }; })
      : Promise.resolve({ status: 0, text: '' })
  ]).then(function (pair) {
    var html = pair[0].text || '';
    var linesJson = _parseJson(pair[1].text || '');

    var ogTitle = html.match(/property=["']og:title["'][^>]*content=["']([^"']+)["']/i);
    var h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    var title = _cleanTitle(h1 ? h1[1] : '')
      || _cleanTitle(ogTitle ? ogTitle[1] : '')
      || _titleFromSlug(pageUrl)
      || titleId
      || '未知片名';

    var cover = _extractCover(html);
    var descM = html.match(/<p[^>]*class=["'][^"']*text-white\/85[^"']*["'][^>]*>([\s\S]*?)<\/p>/i)
      || html.match(/name=["']description["'][^>]*content=["']([^"']+)["']/i);
    var desc = _text(descM ? descM[1] : '');
    if (/爱看片片|海外华人影视聚合/i.test(desc)) desc = '';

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
      cover: cover,
      coverHeaders: cover ? { 'Referer': '', 'Referrer-Policy': 'no-referrer' } : undefined,
      description: desc,
      status: 'unknown',
      genres: [],
      studios: [],
      type: 'anime',
      sourceId: SOURCE_ID,
      episodes: episodes
    };
  });
}

function getEpisodes(seriesUrl) {
  return [];
}

function getVideoSources(episodeUrl) {
  var target = String(episodeUrl || '').trim();
  if (!target) return [];

  if (/\.m3u8(\?|$)/i.test(target)) {
    return [{
      url: target,
      quality: 'auto',
      container: 'hls',
      headers: { Referer: SITE + '/' }
    }];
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
      headers: { Referer: SITE + '/' }
    }];
  });
}
