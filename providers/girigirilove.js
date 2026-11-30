// GirigiriLove — anime source for the Zangetsu provider repo (ani.girigirilove.com).

var SOURCE_ID = (typeof __SOURCE_ID !== 'undefined' && __SOURCE_ID)
  ? String(__SOURCE_ID) : 'girigirilove';

var SITE = 'https://ani.girigirilove.com';
var UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
  + '(KHTML, like Gecko) Chrome/124.0 Safari/537.36';

function getInfo() {
  return {
    name: 'GirigiriLove',
    lang: 'zh',
    baseUrl: SITE,
    logo: SITE + '/favicon.ico',
    type: 'anime',
    version: '1.0.3'
  };
}

function _get(url, ref) {
  return fetch(url, {
    headers: {
      'User-Agent': UA,
      'Referer': ref || SITE + '/'
    },
    timeoutMs: 10000
  })
    .then(function (r) { return (r && r.body) ? String(r.body) : ''; })
    .catch(function () { return ''; });
}

function _text(s) {
  var raw = String(s || '').replace(/<[^>]*>/g, '');
  if (typeof htmlText === 'function') return htmlText(raw).replace(/^\s+|\s+$/g, '');
  return raw.replace(/^\s+|\s+$/g, '');
}

function _absUrl(u, base) {
  var s = String(u || '').replace(/&amp;/g, '&').trim();
  if (!s) return null;
  if (/^https?:\/\//i.test(s)) return s;
  if (/^\/\//.test(s)) return 'https:' + s;
  var root = base || SITE;
  return root.replace(/\/+$/, '') + '/' + s.replace(/^\/+/, '');
}

function _parseCards(segment) {
  var out = [];
  var seen = {};
  var re = /<a\b[^>]*href="([^"]*\/detail\/\d+[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi;
  var m;
  while ((m = re.exec(String(segment || ''))) !== null) {
    var href = _absUrl(m[1], SITE);
    var body = m[2];
    var idMatch = href && href.match(/\/detail\/(\d+)/);
    var id = idMatch ? idMatch[1] : href;
    if (!href || !id || seen[id]) continue;

    var imgMatch = body.match(/<img\b[^>]*>/i);
    var imgTag = imgMatch ? imgMatch[0] : '';
    var srcMatch = imgTag.match(/\bsrc="([^"]+)"/i) || imgTag.match(/\bdata-src="([^"]+)"/i);
    var altMatch = imgTag.match(/\balt="([^"]+)"/i);
    var h3Match = body.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/i);
    var subTitleMatch = body.match(/<p\b[^>]*class="[^"]*text-muted-foreground[^"]*"[^>]*>([\s\S]*?)<\/p>/i);
    var statusMatch = body.match(/bg-gradient-to-t[^>]*>([\s\S]*?)<\/div>/i);

    var title = _text((h3Match && h3Match[1]) || (altMatch && altMatch[1]) || '');
    if (!title) continue;

    seen[id] = 1;
    out.push({
      id: id,
      title: title,
      englishTitle: title,
      subTitle: _text(subTitleMatch && subTitleMatch[1]),
      statusText: _text(statusMatch && statusMatch[1]),
      cover: _absUrl(srcMatch && srcMatch[1], SITE),
      url: '/detail/' + id,
      type: 'anime',
      sourceId: SOURCE_ID
    });
  }
  return out;
}

function _parseEpisodes(html) {
  var scope = String(html || '');
  var gridIdx = scope.indexOf('episode-grid');
  if (gridIdx > -1) {
    var start = Math.max(0, gridIdx - 400);
    var end = scope.indexOf('</div></div></div>', gridIdx);
    scope = scope.substring(start, end > gridIdx ? end : scope.length);
  }

  var eps = [];
  var seen = {};
  var re = /<a\b([^>]*href="([^"]*\/play\/\d+[^"]*)"[^>]*)>([\s\S]*?)<\/a>/gi;
  var m;
  while ((m = re.exec(scope)) !== null) {
    var attrs = m[1];
    var epHref = _absUrl(m[2], SITE);
    var inner = m[3];
    if (!epHref || seen[epHref]) continue;
    seen[epHref] = 1;

    var titleAttr = (attrs.match(/\btitle="([^"]*)"/i) || [])[1];
    var label = _text(inner) || _text(titleAttr) || ('第' + (eps.length + 1) + '集');
    var numMatch = label.match(/(\d+(?:\.\d+)?)/);
    var num = numMatch ? parseFloat(numMatch[1]) : (eps.length + 1);

    eps.push({
      id: String(eps.length),
      number: num,
      title: label,
      url: epHref
    });
  }
  return eps;
}

function search(query, page, opts) {
  var q = String(query || '').trim();
  var p = page || 1;
  if (!q) return Promise.resolve([]);
  var searchUrl = SITE + '/search?q=' + encodeURIComponent(q)
    + (p > 1 ? ('&page=' + encodeURIComponent(p)) : '');
  return _get(searchUrl, SITE + '/').then(function (html) {
    return _parseCards(html);
  }).catch(function () {
    return [];
  });
}

function getHome(opts) {
  return _get(SITE + '/', SITE + '/').then(function (html) {
    var items = _parseCards(html);
    if (!items.length) return [];
    return [{ title: '推荐番剧', items: items }];
  }).catch(function () {
    return [];
  });
}

function getDetail(url, opts) {
  var raw = String(url || '').trim();
  var idMatch = raw.match(/\/detail\/(\d+)/) || raw.match(/^(\d+)$/);
  var id = idMatch ? idMatch[1] : raw;
  var pageUrl = /^https?:\/\//i.test(raw)
    ? raw
    : SITE + (raw.startsWith('/') ? raw : '/detail/' + id);

  return _get(pageUrl, SITE + '/').then(function (html) {
    var h1Match = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
    var title = _text(h1Match && h1Match[1]) || ('番剧 ' + id);

    var coverMatch = html.match(/<img\b[^>]*alt="[^"]*"[^>]*class="[^"]*object-cover[^"]*"[^>]*\bsrc="([^"]+)"/i)
      || html.match(/<img\b[^>]*\bsrc="([^"]+)"[^>]*class="[^"]*object-cover[^"]*"/i);

    var descMatch = html.match(/<p\b[^>]*class="[^"]*whitespace-pre-line[^"]*"[^>]*>([\s\S]*?)<\/p>/i)
      || html.match(/data-slot="accordion-content"[\s\S]*?<p\b[^>]*>([\s\S]*?)<\/p>/i);

    return {
      id: id,
      title: title,
      englishTitle: title,
      url: '/detail/' + id,
      cover: _absUrl(coverMatch && coverMatch[1], SITE),
      description: _text(descMatch && descMatch[1]),
      status: 'unknown',
      genres: [],
      studios: [],
      type: 'anime',
      sourceId: SOURCE_ID,
      episodes: _parseEpisodes(html),
      year: null
    };
  });
}

function getEpisodes(url, opts) {
  return getDetail(url, opts).then(function (d) {
    return (d && d.episodes) || [];
  });
}

function _expandHlsVariants(masterUrl, hdrs) {
  var mk = function (u, q) {
    return {
      url: u,
      quality: q,
      container: /\.m3u8(\?|$)/i.test(u) ? 'hls' : 'mp4',
      headers: hdrs
    };
  };
  var baseItem = mk(masterUrl, 'auto');
  if (!/\.m3u8(\?|$)/i.test(masterUrl)) return Promise.resolve([baseItem]);

  return fetch(masterUrl, {
    headers: { 'User-Agent': hdrs['User-Agent'], 'Referer': hdrs.Referer },
    timeoutMs: 8000
  }).then(function (r) {
    var body = (r && r.body) ? String(r.body) : '';
    var dir = masterUrl.replace(/[^/]*(\?.*)?$/, '');
    var variants = [];
    var re = /#EXT-X-STREAM-INF:[^\n]*?RESOLUTION=\d+x(\d+)[^\n]*\r?\n([^\r\n#]+)/gi;
    var m;
    while ((m = re.exec(body)) !== null) {
      var uri = String(m[2] || '').replace(/^\s+|\s+$/g, '');
      if (!uri) continue;
      variants.push({
        h: parseInt(m[1], 10),
        url: /^https?:\/\//i.test(uri) ? uri : (dir + uri)
      });
    }
    variants.sort(function (a, b) { return b.h - a.h; });
    var out = [baseItem];
    for (var i = 0; i < variants.length; i++) {
      out.push(mk(variants[i].url, variants[i].h + 'p'));
    }
    return out;
  }).catch(function () {
    return [baseItem];
  });
}

function getVideoSources(episodeUrl) {
  var playUrl = _absUrl(episodeUrl, SITE);
  if (!playUrl) return Promise.reject(new Error('GirigiriLove: invalid episode url'));

  return _get(playUrl, SITE + '/').then(function (html) {
    var m3u8Re = /(https?:\/\/[^\s"'<>\\]+?\.m3u8(?:\?[^\s"'<>\\]*)?)/gi;
    var m;
    var found = [];
    var seen = {};
    while ((m = m3u8Re.exec(html)) !== null) {
      var u = m[1].replace(/\\u002F/g, '/').replace(/\\\//g, '/').replace(/&amp;/g, '&').trim();
      if (u && !seen[u]) {
        seen[u] = 1;
        found.push(u);
      }
    }

    if (!found.length) {
      return Promise.reject(new Error(
        'GirigiriLove: playlist.m3u8 not directly in HTML, need player API/iframe hook'
      ));
    }

    var hdrs = {
      'User-Agent': UA,
      'Referer': playUrl,
      'Origin': SITE
    };
    return _expandHlsVariants(found[0], hdrs);
  });
}
