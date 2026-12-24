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
    version: '1.0.1'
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

function _fetchHtml(url) {
  return Promise.resolve()
    .then(function () {
      return fetch(url, {
        headers: {
          'Referer': SITE + '/',
          'User-Agent': UA,
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
        }
      });
    })
    .then(function (res) {
      if (!res) return '';
      if (typeof res === 'string') return res;
      if (typeof res.body === 'string') return res.body;
      if (typeof res.text === 'function') return res.text();
      if (typeof res.text === 'string') return res.text;
      return '';
    })
    .catch(function () {
      return '';
    });
}

function _extractCover(block) {
  var patterns = [
    /data-src=["']([^"']+)["']/i,
    /data-original=["']([^"']+)["']/i,
    /data-lazy-src=["']([^"']+)["']/i,
    /<img[^>]+src=["']([^"']+)["']/i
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

function _parseCards(html) {
  var items = [];
  var seen = {};
  var re = /<a[^>]+href=["'](\/title\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  var m;
  while ((m = re.exec(html)) !== null) {
    var href = m[1].replace(/&amp;/g, '&').trim();
    if (seen[href]) continue;

    var start = Math.max(0, m.index - 500);
    var end = Math.min(html.length, m.index + m[0].length + 700);
    var block = html.slice(start, end);

    var titleM = block.match(/alt=["']([^"']{1,80})["']/i)
      || m[0].match(/title=["']([^"']{1,80})["']/i);
    var title = _text(titleM ? titleM[1] : m[2]);
    if (!title || title.length > 80) continue;
    if (/^(立即播放|播放|详情|查看更多|搜索|首页)$/i.test(title)) continue;

    var cover = _extractCover(block);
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
  return _fetchHtml(SITE + '/').then(function (html) {
    var items = _parseCards(html);
    return items.length ? [{ title: '推荐更新', items: items }] : [];
  });
}

function getHomePage(rowId, page, opts) {
  return [];
}

function search(query, page, opts) {
  var q = String(query || '').trim();
  if (!q) return [];
  var p = (page && page > 0) ? parseInt(page, 10) : 1;
  var urls = [
    SITE + '/search?q=' + encodeURIComponent(q) + (p > 1 ? '&page=' + p : ''),
    SITE + '/vod/search.html?wd=' + encodeURIComponent(q) + (p > 1 ? '&page=' + p : '')
  ];
  function tryUrl(i) {
    if (i >= urls.length) return [];
    return _fetchHtml(urls[i]).then(function (html) {
      var list = _parseCards(html);
      return list.length ? list : tryUrl(i + 1);
    });
  }
  return tryUrl(0);
}

function _titleFromSlug(url) {
  var m = String(url || '').match(/\/title\/ik\d+[-_](.+?)(?:[?#].*)?$/i);
  if (!m || !m[1]) return '';
  try {
    return decodeURIComponent(m[1]).replace(/[-_]+/g, ' ').trim();
  } catch (e) {
    return m[1].trim();
  }
}

function getDetail(url) {
  var pageUrl = _abs(url) || (SITE + '/title/ik802616-云初令');
  return _fetchHtml(pageUrl).then(function (html) {
    var ogTitle = html.match(/property=["']og:title["'][^>]*content=["']([^"']+)["']/i);
    var h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    var title = _text(h1 ? h1[1] : (ogTitle ? ogTitle[1] : ''));
    if (!title || /iKanPP\s*[—–-]\s*海外华人/i.test(title)) {
      title = _titleFromSlug(pageUrl) || '未知片名';
    }

    var cover = _extractCover(html);
    var descM = html.match(/<p[^>]*class=["'][^"']*text-white\/85[^"']*["'][^>]*>([\s\S]*?)<\/p>/i)
      || html.match(/name=["']description["'][^>]*content=["']([^"']+)["']/i);

    var episodes = [];
    var seen = {};
    var epRe = /(?:data-(?:ep|episode|index|num)|href=["'][^"']*(?:ep|episode)=)["']?(\d+)["']?/gi;
    var em;
    while ((em = epRe.exec(html)) !== null) {
      var num = parseInt(em[1], 10);
      if (!num || num > 500 || seen[num]) continue;
      seen[num] = 1;
      episodes.push({
        id: String(num),
        number: num,
        title: '第' + num + '集',
        url: pageUrl + '#ep=' + num
      });
    }
    episodes.sort(function (a, b) { return a.number - b.number; });

    return {
      id: pageUrl,
      title: title,
      url: pageUrl,
      cover: cover,
      coverHeaders: cover ? { Referer: SITE + '/', 'User-Agent': UA } : undefined,
      description: _text(descM ? descM[1] : ''),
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
  var raw = String(episodeUrl || '');
  var pageUrl = _abs(raw.split('#')[0]);
  if (!pageUrl) return [];
  return _fetchHtml(pageUrl).then(function (html) {
    var cleaned = String(html || '').replace(/\\\//g, '/');
    var m = cleaned.match(/(https?:\/\/[^\s"'<>\\]+\.m3u8[^\s"'<>\\]*)/i);
    if (m && m[1]) {
      return [{
        url: m[1],
        quality: 'auto',
        container: 'hls',
        headers: { Referer: pageUrl, 'User-Agent': UA }
      }];
    }
    var iframe = cleaned.match(/<iframe[^>]+src=["']([^"']+)["']/i);
    if (iframe && iframe[1] && typeof extractVideo === 'function') {
      return extractVideo(_abs(iframe[1]), { headers: { Referer: pageUrl, 'User-Agent': UA } });
    }
    return [];
  });
}
