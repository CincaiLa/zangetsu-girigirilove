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
    logo: 'icons/lmm21.png',
    type: 'anime',
    version: '1.1.1'
  };
}

function _get(url, ref) {
  var opts = {
    headers: {
      'User-Agent': UA,
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      'Referer': ref || (SITE + '/')
    }
  };
  return Promise.resolve()
    .then(function () {
      return fetch(url, opts);
    })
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

function _isNoiseTitle(t) {
  var s = String(t || '').replace(/^\s+|\s+$/g, '');
  if (!s || s.length > 80) return true;
  if (/^(?:更新至\d+[话集]|全\d+[话集](?:,已完结)?|HD高清|未更新|\d+(?:\.\d+)?分)$/i.test(s)) {
    return true;
  }
  if (/lmm21|路漫漫|首页|电影|连续剧|动漫|综艺|短剧|排行榜|留言|下载|查看更多|立即播放|最新番剧|热门影片|影片专题|今日更新/i.test(s)) {
    return true;
  }
  return false;
}

function _parseItems(html) {
  var items = [];
  if (!html) return items;

  var seen = {};
  var re = /<div\s+class=["'][^"']*video-img-box[^"']*["'][^>]*>/gi;
  var m;
  while ((m = re.exec(html)) !== null) {
    var block = html.slice(m.index, Math.min(html.length, m.index + 1800));
    var hrefM = block.match(/href=["'](\/detail\/\d+\.html)["']/i);
    if (!hrefM || !hrefM[1]) continue;

    var href = _decodeEntities(hrefM[1]).trim();
    if (seen[href]) continue;

    var titleM = block.match(/<h6[^>]*class=["'][^"']*title[^"']*["'][^>]*>([\s\S]*?)<\/h6>/i);
    var title = titleM ? _text(titleM[1]) : '';
    if (!title || _isNoiseTitle(title)) continue;

    var coverM = block.match(/data-src=["']([^"']+)["']/i);
    var cover = (coverM && coverM[1] && coverM[1].indexOf('placeholder-') === -1)
      ? _absUrl(coverM[1], SITE) : null;

    var labelM = block.match(/<span\s+class=["']label["'][^>]*>([\s\S]*?)<\/span>/i);
    var statusText = labelM ? _text(labelM[1]) : '';

    seen[href] = 1;
    items.push({
      id: href,
      title: title,
      englishTitle: title,
      subTitle: statusText,
      statusText: statusText,
      cover: cover,
      url: _absUrl(href, SITE) || href,
      year: null,
      type: 'anime',
      sourceId: SOURCE_ID
    });
  }

  if (items.length > 0) return items;

  // 兜底：直接抓 /detail/数字.html 链接
  var aRe = /<a[^>]+href=["'](\/detail\/\d+\.html)["'][^>]*>([\s\S]*?)<\/a>/gi;
  var am;
  while ((am = aRe.exec(html)) !== null) {
    var dHref = _decodeEntities(am[1]).trim();
    if (seen[dHref]) continue;
    var snippet = html.slice(Math.max(0, am.index - 400), Math.min(html.length, am.index + 700));
    var h6 = snippet.match(/<h6[^>]*class=["'][^"']*title[^"']*["'][^>]*>([\s\S]*?)<\/h6>/i);
    var t = h6 ? _text(h6[1]) : _text(am[2]);
    if (!t || _isNoiseTitle(t)) continue;
    seen[dHref] = 1;
    items.push({
      id: dHref,
      title: t,
      englishTitle: t,
      subTitle: '',
      statusText: '',
      cover: null,
      url: _absUrl(dHref, SITE) || dHref,
      year: null,
      type: 'anime',
      sourceId: SOURCE_ID
    });
  }
  return items;
}

function getHome() {
  return _get(SITE + '/', SITE + '/').then(function (html) {
    var items = _parseItems(html);
    return items.length ? [{ title: '热门更新', items: items }] : [];
  }).catch(function () { return []; });
}

function search(query, page) {
  var q = String(query || '').trim();
  if (!q) return Promise.resolve([]);
  var p = (page && page > 0) ? parseInt(page, 10) : 1;
  var u = SITE + '/vod/search.html?wd=' + encodeURIComponent(q) + (p > 1 ? ('&page=' + p) : '');
  return _get(u, SITE + '/').then(_parseItems).catch(function () { return []; });
}

function _extractEpNumber(label, idx) {
  var m = String(label || '').match(/(\d+(?:\.\d+)?)/);
  return m ? parseFloat(m[1]) : (idx + 1);
}

function getDetail(url) {
  var pageUrl = _absUrl(url, SITE) || (SITE + '/detail/8308.html');
  return _get(pageUrl, SITE + '/').then(function (html) {
    var h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    var title = h1 ? _text(h1[1]) : '未知片名';

    var episodes = [];
    var seen = {};
    var epRe = /<a[^>]+href=["'](\/play\/\d+_\d+_\d+\.html)["'][^>]*>([\s\S]*?)<\/a>/gi;
    var em;
    var idx = 0;
    while ((em = epRe.exec(html)) !== null) {
      var epUrl = _absUrl(_decodeEntities(em[1]), SITE);
      if (!epUrl || seen[epUrl]) continue;
      seen[epUrl] = 1;
      var epTitle = _text(em[2]) || ('第' + (idx + 1) + '集');
      episodes.push({
        id: String(idx + 1),
        number: _extractEpNumber(epTitle, idx),
        title: epTitle,
        url: epUrl
      });
      idx++;
    }

    return {
      id: pageUrl,
      title: title,
      englishTitle: title,
      url: pageUrl,
      cover: null,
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

function getEpisodes(url) {
  return getDetail(url).then(function (d) { return (d && d.episodes) || []; });
}

function getVideoSources() {
  return Promise.reject(new Error('LMM21: yunbox requires webview'));
}
