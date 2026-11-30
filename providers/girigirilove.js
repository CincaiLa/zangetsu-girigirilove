// GirigiriLove — anime source for the Zangetsu provider repo (ani.girigirilove.com).

var SOURCE_ID = (typeof __SOURCE_ID !== 'undefined' && __SOURCE_ID)
  ? String(__SOURCE_ID) : 'girigirilove';

var SITE = 'https://ani.girigirilove.com';
var API_BASE = 'https://m3u8.girigirilove.com/api.php/Vod';
var UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
  + '(KHTML, like Gecko) Chrome/124.0 Safari/537.36';

function getInfo() {
  return {
    name: 'GirigiriLove',
    lang: 'zh',
    baseUrl: SITE,
    logo: SITE + '/favicon.ico',
    type: 'anime',
    version: '1.1.0'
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

function _getJson(url, ref) {
  return _get(url, ref).then(function (body) {
    if (!body) return null;
    try {
      return JSON.parse(body);
    } catch (e) {
      return null;
    }
  });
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

function _buildVodListUrl(opts) {
  var o = opts || {};
  var offset = o.offset != null ? o.offset : 0;
  var limit = o.limit != null ? o.limit : 24;
  var params = [
    'offset=' + encodeURIComponent(offset),
    'limit=' + encodeURIComponent(limit),
    'vod_weekday=' + encodeURIComponent(o.vod_weekday || ''),
    'vod_letter=' + encodeURIComponent(o.vod_letter || ''),
    'vod_tag=' + encodeURIComponent(o.vod_tag || ''),
    'vod_name=' + encodeURIComponent(o.vod_name || ''),
    'vod_blurb=' + encodeURIComponent(o.vod_blurb || ''),
    'vod_area=' + encodeURIComponent(o.vod_area || ''),
    'vod_year=' + encodeURIComponent(o.vod_year || ''),
    'orderby=' + encodeURIComponent(o.orderby || ''),
    'vod_class=' + encodeURIComponent(o.vod_class || ''),
    'vod_lang=' + encodeURIComponent(o.vod_lang || ''),
    'vod_version=' + encodeURIComponent(o.vod_version || ''),
    'vod_state=' + encodeURIComponent(o.vod_state || ''),
    'user_id=' + encodeURIComponent(o.user_id || '')
  ];
  return API_BASE + '/get_list?' + params.join('&');
}

function _extractRows(json) {
  if (!json) return [];
  if (Array.isArray(json)) return json;
  if (Array.isArray(json.list)) return json.list;
  if (Array.isArray(json.rows)) return json.rows;
  if (json.data) {
    if (Array.isArray(json.data)) return json.data;
    if (Array.isArray(json.data.list)) return json.data.list;
    if (Array.isArray(json.data.rows)) return json.data.rows;
    if (Array.isArray(json.data.items)) return json.data.items;
  }
  if (Array.isArray(json.items)) return json.items;
  return [];
}

function _mapVodItem(item) {
  if (!item || typeof item !== 'object') return null;
  var rawId = item.vod_id != null ? item.vod_id
    : (item.id != null ? item.id : (item.vodId != null ? item.vodId : ''));
  var id = String(rawId || '').trim();
  var title = _text(
    item.vod_name || item.title || item.name || item.vod_title || ''
  );
  if (!id && !title) return null;

  var subTitle = _text(
    item.vod_sub || item.vod_en || item.sub_title || item.remarks || item.vod_remarks || ''
  );
  var rawCover = item.vod_pic || item.pic || item.cover || item.image || item.img || item.poster || '';
  var year = item.vod_year || item.year || null;

  return {
    id: id || title,
    title: title || ('番剧 ' + id),
    englishTitle: title || ('番剧 ' + id),
    subTitle: subTitle,
    cover: _absUrl(rawCover, SITE),
    url: id ? ('/detail/' + id) : '',
    year: year ? String(year) : null,
    type: 'anime',
    sourceId: SOURCE_ID
  };
}

function _parseCardsFromHtml(segment) {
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
    var title = _text((h3Match && h3Match[1]) || (altMatch && altMatch[1]) || '');
    if (!title) continue;

    seen[id] = 1;
    out.push({
      id: id,
      title: title,
      englishTitle: title,
      cover: _absUrl(srcMatch && srcMatch[1], SITE),
      url: '/detail/' + id,
      type: 'anime',
      sourceId: SOURCE_ID
    });
  }
  return out;
}

function _parseEpisodesFromHtml(html) {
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
  var p = (page && page > 0) ? parseInt(page, 10) : 1;
  var limit = 24;
  var offset = (p - 1) * limit;
  if (!q) return Promise.resolve([]);

  var url = _buildVodListUrl({
    offset: offset,
    limit: limit,
    vod_name: q
  });

  return _getJson(url, SITE + '/').then(function (json) {
    var rows = _extractRows(json);
    var out = [];
    for (var i = 0; i < rows.length; i++) {
      var mapped = _mapVodItem(rows[i]);
      if (mapped) out.push(mapped);
    }
    return out;
  }).catch(function () {
    return [];
  });
}

function getHome(opts) {
  var o = opts || {};
  var page = (o.page && o.page > 0) ? parseInt(o.page, 10) : 1;
  var limit = 24;
  var offset = (page - 1) * limit;

  var url = _buildVodListUrl({
    offset: offset,
    limit: limit,
    orderby: o.orderby || ''
  });

  return _getJson(url, SITE + '/').then(function (json) {
    var rows = _extractRows(json);
    var items = [];
    for (var i = 0; i < rows.length; i++) {
      var mapped = _mapVodItem(rows[i]);
      if (mapped) items.push(mapped);
    }
    if (!items.length) return [];
    return [{ title: '最新更新', items: items }];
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
      episodes: _parseEpisodesFromHtml(html),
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
