var SOURCE_ID = 'ikanpp';
var SITE = 'https://www.ikanpp.com';

function getInfo() {
  return {
    name: 'iKanPP',
    lang: 'zh',
    baseUrl: SITE,
    logo: SITE + '/favicon.ico',
    type: 'anime',
    version: '1.0.0'
  };
}

function _abs(u) {
  if (!u) return null;
  if (typeof absUrl === 'function') return absUrl(SITE, u);
  if (/^https?:\/\//i.test(u)) return u;
  if (/^\/\//.test(u)) return 'https:' + u;
  return SITE.replace(/\/+$/, '') + '/' + String(u).replace(/^\/+/, '');
}

function _text(s) {
  var raw = String(s || '').replace(/<[^>]*>/g, ' ');
  if (typeof htmlText === 'function') return htmlText(raw).trim();
  return raw.replace(/\s+/g, ' ').trim();
}

function _fetchHtml(url) {
  return fetch(url, {
    headers: {
      'Referer': SITE + '/',
      'User-Agent': 'Mozilla/5.0'
    }
  }).then(function (res) {
    if (!res) return '';
    if (typeof res === 'string') return res;
    if (typeof res.body === 'string') return res.body;
    if (typeof res.text === 'string') return res.text;
    return '';
  }).catch(function () {
    return '';
  });
}

function getHome() {
  return _fetchHtml(SITE + '/').then(function (html) {
    var items = [];
    var seen = {};
    var re = /<a[^>]+href=["'](\/title\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    var m;
    while ((m = re.exec(html)) !== null) {
      var href = m[1];
      if (seen[href]) continue;
      var block = html.slice(Math.max(0, m.index - 300), Math.min(html.length, m.index + 800));
      var titleM = block.match(/alt=["']([^"']+)["']/i) || block.match(/title=["']([^"']+)["']/i);
      var title = _text(titleM ? titleM[1] : m[2]);
      if (!title || title.length > 60) continue;
      var imgM = block.match(/data-src=["']([^"']+)["']/i) || block.match(/<img[^>]+src=["']([^"']+)["']/i);
      seen[href] = 1;
      items.push({
        id: href,
        title: title,
        url: _abs(href),
        cover: imgM ? _abs(imgM[1]) : null,
        type: 'anime',
        sourceId: SOURCE_ID
      });
    }
    return items.length ? [{ title: '推荐更新', items: items }] : [];
  });
}

function getHomePage(rowId, page, opts) {
  return [];
}

function search(query, page, opts) {
  var q = String(query || '').trim();
  if (!q) return [];
  var url = SITE + '/search?q=' + encodeURIComponent(q);
  return _fetchHtml(url).then(function (html) {
    var items = [];
    var seen = {};
    var re = /<a[^>]+href=["'](\/title\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    var m;
    while ((m = re.exec(html)) !== null) {
      var href = m[1];
      if (seen[href]) continue;
      seen[href] = 1;
      items.push({
        id: href,
        title: _text(m[2]) || href,
        url: _abs(href),
        cover: null,
        type: 'anime',
        sourceId: SOURCE_ID
      });
    }
    return items;
  });
}

function getDetail(url) {
  var pageUrl = _abs(url) || (SITE + '/title/ik802616-云初令');
  return _fetchHtml(pageUrl).then(function (html) {
    var h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    var title = _text(h1 ? h1[1] : '未知片名');
    var descM = html.match(/<p[^>]*class=["'][^"']*text-white\/85[^"']*["'][^>]*>([\s\S]*?)<\/p>/i);
    var episodes = [];
    var seen = {};
    var epRe = /data-(?:ep|episode|index|num)=["']?(\d+)["']?/gi;
    var em;
    while ((em = epRe.exec(html)) !== null) {
      var num = parseInt(em[1], 10);
      if (!num || seen[num]) continue;
      seen[num] = 1;
      episodes.push({
        id: String(num),
        number: num,
        title: '第' + num + '集',
        url: pageUrl + '#ep=' + num
      });
    }
    if (!episodes.length) {
      episodes.push({ id: '1', number: 1, title: '第1集', url: pageUrl + '#ep=1' });
    }
    return {
      id: pageUrl,
      title: title,
      url: pageUrl,
      cover: null,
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
  var pageUrl = _abs(String(episodeUrl || '').split('#')[0]);
  if (!pageUrl) return [];
  return _fetchHtml(pageUrl).then(function (html) {
    var cleaned = String(html || '').replace(/\\\//g, '/');
    var m = cleaned.match(/(https?:\/\/[^\s"'<>\\]+\.m3u8[^\s"'<>\\]*)/i);
    if (m && m[1]) {
      return [{
        url: m[1],
        quality: 'auto',
        container: 'hls',
        headers: { Referer: pageUrl }
      }];
    }
    var iframe = cleaned.match(/<iframe[^>]+src=["']([^"']+)["']/i);
    if (iframe && iframe[1] && typeof extractVideo === 'function') {
      return extractVideo(_abs(iframe[1]), { headers: { Referer: pageUrl } });
    }
    return [];
  });
}
