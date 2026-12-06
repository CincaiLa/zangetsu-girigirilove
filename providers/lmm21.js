var SOURCE_ID = (typeof __SOURCE_ID !== 'undefined' && __SOURCE_ID)
  ? String(__SOURCE_ID) : 'lmm21';

var SITE = 'https://www.lmm21.com';
var UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
  + '(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function getInfo() {
  return {
    name: 'LMM21',
    lang: 'zh',
    baseUrl: SITE,
    logo: SITE + '/favicon.ico',
    type: 'anime',
    version: '1.0.0'
  };
}

function _get(url, ref) {
  return fetch(url, {
    headers: {
      'User-Agent': UA,
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      'Referer': ref || (SITE + '/')
    },
    timeoutMs: 10000
  })
    .then(function (r) {
      if (typeof r === 'string') return r;
      if (r && typeof r.body === 'string') return r.body;
      if (r && r.body != null) return String(r.body);
      return '';
    })
    .catch(function () { return ''; });
}

function _decodeEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function _text(s) {
  var raw = _decodeEntities(String(s || '')).replace(/<[^>]*>/g, ' ');
  if (typeof htmlText === 'function') {
    return htmlText(raw).replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
  }
  return raw.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
}

function _absUrl(u, base) {
  var s = _decodeEntities(String(u || '')).replace(/^\s+|\s+$/g, '');
  if (!s) return null;
  if (/^https?:\/\//i.test(s)) return s;
  if (/^\/\//.test(s)) return 'https:' + s;
  var root = base || SITE;
  return root.replace(/\/+$/, '') + '/' + s.replace(/^\/+/, '');
}

function _isNoiseTitle(t) {
  var s = String(t || '').replace(/^\s+|\s+$/g, '');
  if (!s || s.length > 80) return true;
  if (/lmm21|首页|电影|连续剧|动漫|综艺|短剧|排行榜|留言|下载|查看更多|立即播放/i.test(s)) {
    return true;
  }
  return false;
}

function _parseItems(html) {
  var items = [];
  if (!html) return items;

  var seen = {};
  var linkRegex = /<a[^>]+href=["']([^"']*(?:detail|vod|play|show|bangumi)[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
  var m;
  while ((m = linkRegex.exec(html)) !== null) {
    var href = _decodeEntities(m[1]).replace(/^\s+|\s+$/g, '');
    if (!href || href === '#' || href.indexOf('javascript:') === 0) continue;

    var key = href.split('?')[0];
    if (seen[key]) continue;

    var start = Math.max(0, m.index - 600);
    var end = Math.min(html.length, m.index + 900);
    var snippet = html.slice(start, end);

    var title = '';
    var titleAttr = m[0].match(/(?:title|alt)=["']([^"']+)["']/i);
    if (titleAttr && titleAttr[1] && !_isNoiseTitle(titleAttr[1])) {
      title = _text(titleAttr[1]);
    }
    if (!title) {
      var innerText = _text(m[2]);
      if (innerText && !_isNoiseTitle(innerText)) {
        title = innerText;
      }
    }
    if (!title) {
      var altInBlock = snippet.match(/(?:title|alt)=["']([^"']+)["']/i);
      if (altInBlock && altInBlock[1] && !_isNoiseTitle(altInBlock[1])) {
        title = _text(altInBlock[1]);
      }
    }
    if (!title) continue;

    var cover = null;
    var picMatches = snippet.match(/(?:data-original|data-src|data-bg|src)=["']([^"']+)["']/gi) || [];
    for (var i = 0; i < picMatches.length; i++) {
      var um = picMatches[i].match(/=["']([^"']+)["']/);
      if (um && um[1]) {
        var u = um[1];
        if (
          u.indexOf('logo') === -1 &&
          u.indexOf('loading') === -1 &&
          u.indexOf('avatar') === -1 &&
          u.indexOf('favicon') === -1 &&
          u.indexOf('blank') === -1
        ) {
          cover = _absUrl(u, SITE);
          break;
        }
      }
    }

    seen[key] = 1;
    items.push({
      id: key,
      title: title,
      englishTitle: title,
      subTitle: '',
      statusText: '',
      cover: cover,
      url: _absUrl(href, SITE) || href,
      year: null,
      type: 'anime',
      sourceId: SOURCE_ID
    });
  }

  return items;
}

function getHome(opts) {
  return _get(SITE + '/', SITE + '/').then(function (html) {
    var items = _parseItems(html);
    return items.length ? [{ title: '热门更新', items: items }] : [];
  }).catch(function () {
    return [];
  });
}

function search(query, page, opts) {
  var q = String(query || '').replace(/^\s+|\s+$/g, '');
  var p = (page && page > 0) ? parseInt(page, 10) : 1;
  if (!q) return Promise.resolve([]);

  var candidates = [
    SITE + '/index.php/vod/search.html?wd=' + encodeURIComponent(q) + (p > 1 ? ('&page=' + p) : ''),
    SITE + '/search.html?wd=' + encodeURIComponent(q) + (p > 1 ? ('&page=' + p) : ''),
    SITE + '/search?q=' + encodeURIComponent(q)
  ];

  function tryIdx(idx) {
    if (idx >= candidates.length) return Promise.resolve([]);
    return _get(candidates[idx], SITE + '/').then(function (html) {
      var list = _parseItems(html);
      if (list.length > 0) return list;
      return tryIdx(idx + 1);
    });
  }

  return tryIdx(0).catch(function () { return []; });
}

function _extractEpNumber(label, fallbackIdx) {
  var s = String(label || '');
  var m = s.match(/第\s*(\d+(?:\.\d+)?)\s*[集话話]/i)
    || s.match(/\b(?:ep|episode)\s*0*(\d+(?:\.\d+)?)\b/i)
    || s.match(/(?:^|[^\d])0*(\d+(?:\.\d+)?)(?:[^\d]|$)/);
  if (m && m[1]) {
    var n = parseFloat(m[1]);
    if (!isNaN(n)) return n;
  }
  return fallbackIdx + 1;
}

function getDetail(url, opts) {
  var pageUrl = _absUrl(url, SITE) || (SITE + '/');
  return _get(pageUrl, SITE + '/').then(function (html) {
    var h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    var title = h1 ? _text(h1[1]) : '';
    if (!title) {
      var tTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      if (tTag) title = _text(tTag[1].split(/[-_|]/)[0]);
    }

    var cover = null;
    var imgMatch = html.match(/(?:data-original|data-src)["']?\s*[:=]\s*["']([^"']+\.(?:jpg|jpeg|png|webp)[^"']*)["']/i)
      || html.match(/<img[^>]+src=["']([^"']+\.(?:jpg|jpeg|png|webp)[^"']*)["']/i);
    if (imgMatch && imgMatch[1]) {
      cover = _absUrl(imgMatch[1], SITE);
    }

    var episodes = [];
    var seenEp = {};
    var epRegex = /<a[^>]+href=["']([^"']*(?:play|ep|watch)[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
    var em;
    var idx = 0;
    while ((em = epRegex.exec(html)) !== null) {
      var epHref = _absUrl(_decodeEntities(em[1]), SITE);
      if (!epHref || seenEp[epHref]) continue;
      seenEp[epHref] = 1;
      var epTitle = _text(em[2]) || ('第' + (idx + 1) + '集');
      episodes.push({
        id: String(idx + 1),
        number: _extractEpNumber(epTitle, idx),
        title: epTitle,
        url: epHref
      });
      idx++;
    }

    return {
      id: pageUrl,
      title: title || '未知片名',
      englishTitle: title || '未知片名',
      subTitle: '',
      url: pageUrl,
      cover: cover,
      description: '',
      status: 'unknown',
      genres: [],
      studios: [],
      type: 'anime',
      sourceId: SOURCE_ID,
      episodes: episodes,
      year: null
    };
  });
}

function getEpisodes(url, opts) {
  return getDetail(url, opts).then(function (d) {
    return (d && d.episodes) || [];
  });
}

function getVideoSources(episodeUrl) {
  var playUrl = _absUrl(episodeUrl, SITE);
  if (!playUrl) return Promise.reject(new Error('LMM21: empty episode url'));

  return _get(playUrl, SITE + '/').then(function (html) {
    var m = html.match(/["']?(?:url|src|play_url)["']?\s*[:=]\s*["'](https?:\/\/[^"']+\.m3u8[^"']*)["']/i)
      || html.match(/(https?:\/\/[^\s"'<>\\]+\.m3u8[^\s"'<>\\]*)/i)
      || html.match(/(https?:\/\/[^\s"'<>\\]+\.mp4[^\s"'<>\\]*)/i);

    if (!m || !m[1]) {
      throw new Error('LMM21: stream url not found');
    }

    var streamUrl = _decodeEntities(m[1]).replace(/\\\//g, '/').replace(/\\u002F/g, '/');
    var isHls = /\.m3u8(\?|$)/i.test(streamUrl);

    return [{
      url: streamUrl,
      quality: 'auto',
      container: isHls ? 'hls' : 'mp4',
      headers: {
        'User-Agent': UA,
        'Referer': SITE + '/'
      }
    }];
  });
}
