var SOURCE_ID = (typeof __SOURCE_ID !== 'undefined' && __SOURCE_ID)
  ? String(__SOURCE_ID) : 'ikanpp';

var SITE = 'https://www.ikanpp.com';
var UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
  + '(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function getInfo() {
  return {
    name: 'iKanPP',
    lang: 'zh',
    baseUrl: SITE,
    logo: 'icons/ikanpp.png',
    type: 'anime',
    version: '1.0.0'
  };
}

function _get(url, ref) {
  var opts = {
    headers: {
      'User-Agent': UA,
      'Accept': 'text/html,application/json,application/xhtml+xml,*/*;q=0.8',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      'Referer': ref || (SITE + '/')
    }
  };
  return Promise.resolve()
    .then(function () { return fetch(url, opts); })
    .then(function (r) {
      if (!r) return '';
      if (typeof r === 'string') return r;
      if (typeof r.body === 'string') return r.body;
      if (typeof r.text === 'function') return r.text();
      if (typeof r.text === 'string') return r.text;
      if (r.body != null) return String(r.body);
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

function _parseTitleItems(html) {
  var items = [];
  if (!html) return items;
  var seen = {};
  var re = /<a[^>]+href=["'](\/title\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  var m;
  while ((m = re.exec(html)) !== null) {
    var href = _decodeEntities(m[1]).trim();
    if (seen[href]) continue;

    var block = html.slice(Math.max(0, m.index - 400), Math.min(html.length, m.index + 900));
    var titleM = block.match(/alt=["']([^"']+)["']/i)
      || block.match(/title=["']([^"']+)["']/i);
    var title = titleM ? _text(titleM[1]) : _text(m[2]);
    if (!title || title.length > 60) continue;

    var coverM = block.match(/data-src=["']([^"']+)["']/i)
      || block.match(/<img[^>]+src=["']([^"']+)["']/i);
    var cover = (coverM && coverM[1] && coverM[1].indexOf('logo') === -1)
      ? _absUrl(coverM[1], SITE) : null;

    seen[href] = 1;
    items.push({
      id: href,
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

function getHome() {
  return _get(SITE + '/', SITE + '/').then(function (html) {
    var items = _parseTitleItems(html);
    return items.length ? [{ title: '推荐更新', items: items }] : [];
  }).catch(function () { return []; });
}

function search(query, page) {
  var q = String(query || '').trim();
  if (!q) return Promise.resolve([]);
  var p = (page && page > 0) ? parseInt(page, 10) : 1;
  var candidates = [
    SITE + '/search?q=' + encodeURIComponent(q) + (p > 1 ? ('&page=' + p) : ''),
    SITE + '/vod/search.html?wd=' + encodeURIComponent(q) + (p > 1 ? ('&page=' + p) : '')
  ];
  function tryNext(i) {
    if (i >= candidates.length) return Promise.resolve([]);
    return _get(candidates[i], SITE + '/').then(function (html) {
      var list = _parseTitleItems(html);
      return list.length ? list : tryNext(i + 1);
    });
  }
  return tryNext(0).catch(function () { return []; });
}

function _extractM3u8(text) {
  var cleaned = _decodeEntities(String(text || ''))
    .replace(/\\\//g, '/')
    .replace(/\\u002F/gi, '/');
  var m = cleaned.match(/(https?:\/\/[^\s"'<>\\]+\.m3u8[^\s"'<>\\]*)/i);
  return m && m[1] ? m[1] : '';
}

function getDetail(url) {
  var pageUrl = _absUrl(url, SITE) || (SITE + '/title/ik802616-云初令');
  return _get(pageUrl, SITE + '/').then(function (html) {
    var h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    var title = h1 ? _text(h1[1]) : '';
    if (!title) {
      var t = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      title = t ? _text(t[1].split(/[（(|_-]/)[0]) : '未知片名';
    }

    var descM = html.match(/<p[^>]*class=["'][^"']*text-white\/85[^"']*["'][^>]*>([\s\S]*?)<\/p>/i);
    var desc = descM ? _text(descM[1]) : '';

    var episodes = [];
    var epRe = /data-(?:ep|episode|index|num)=["']?(\d+)["']?[^>]*>([\s\S]*?)<\//gi;
    var em;
    var seen = {};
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

    // 兜底：若页面是纯客户端渲染、HTML 里没写死选集节点，先给 1 集占位测试播放解析
    if (!episodes.length) {
      episodes.push({
        id: '1',
        number: 1,
        title: '第1集',
        url: pageUrl + '#ep=1'
      });
    }

    return {
      id: pageUrl,
      title: title,
      englishTitle: title,
      url: pageUrl,
      cover: null,
      description: desc,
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

function getEpisodes(url) {
  return getDetail(url).then(function (d) { return (d && d.episodes) || []; });
}

function getVideoSources(episodeUrl) {
  var raw = String(episodeUrl || '');
  var pageUrl = _absUrl(raw.split('#')[0], SITE);
  if (!pageUrl) return Promise.reject(new Error('iKanPP: empty url'));

  return _get(pageUrl, SITE + '/').then(function (html) {
    var stream = _extractM3u8(html);
    if (!stream) {
      throw new Error('iKanPP: no m3u8 in HTML (likely API/JS signed)');
    }
    return [{
      url: stream,
      quality: 'auto',
      container: 'hls',
      headers: {
        'User-Agent': UA,
        'Referer': pageUrl
      }
    }];
  });
}
