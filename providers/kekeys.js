// 可可影视 — Zangetsu provider (支持动漫及综合影视栏目)

var SOURCE_ID = (typeof __SOURCE_ID !== 'undefined' && __SOURCE_ID)
  ? String(__SOURCE_ID) : 'kekeys';

var SITE = 'https://www.kkys01.com';
var STATIC_HOST = 'https://vf.jzxjlj.com';
var UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
  + '(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function getInfo() {
  return {
    name: '可可影视',
    lang: 'zh',
    baseUrl: SITE,
    logo: STATIC_HOST + '/vod_pc_static_kkdy/images/favicon.ico?ver=2342423',
    type: 'anime',
    version: '1.0.0'
  };
}

function _get(url, ref) {
  return fetch(url, {
    headers: {
      'User-Agent': UA,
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

function _extractVodId(raw) {
  var s = String(raw || '').replace(/^\s+|\s+$/g, '');
  var m = s.match(/\/detail\/(\d+)/) || s.match(/\/play\/(\d+)/) || s.match(/^(\d+)$/);
  return m ? m[1] : s;
}

/**
 * 宽松提取页面中的所有 /detail/<id>.html 影片卡片，避免漏抓不同板块/频道的卡片
 */
function _parseCards(html) {
  var items = [];
  if (!html) return items;

  var seen = {};
  // 先按 module-item 块匹配
  var blockRegex = /<div\s+class="module-item"[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/gi;
  var bm;
  while ((bm = blockRegex.exec(html)) !== null) {
    var block = bm[0];
    var hrefMatch = block.match(/href="(\/detail\/(\d+)\.html)"/i);
    if (!hrefMatch) continue;
    var href = hrefMatch[1];
    var id = hrefMatch[2];
    if (seen[id]) continue;

    var cover = null;
    var picMatches = block.match(/(?:data-original|data-src|src)="([^"]+)"/gi) || [];
    for (var i = 0; i < picMatches.length; i++) {
      var uMatch = picMatches[i].match(/="([^"]+)"/);
      if (uMatch && uMatch[1]) {
        var u = uMatch[1];
        if (u.indexOf('logo_placeholder') === -1 && u.indexOf('loading.png') === -1 && u.indexOf('avatar.png') === -1) {
          cover = _absUrl(u, SITE);
          break;
        }
      }
    }

    var title = '';
    var titleRegex = /<div\s+class="v-item-title"[^>]*>([\s\S]*?)<\/div>/gi;
    var tm;
    while ((tm = titleRegex.exec(block)) !== null) {
      var cand = _text(tm[1]);
      if (cand && !/kekys\.com/i.test(cand) && !/^可可影视/.test(cand)) {
        title = cand;
        break;
      }
    }
    if (!title) {
      var altMatch = block.match(/<img[^>]+alt="([^"]+)"/i);
      if (altMatch && altMatch[1]) {
        var altCand = _text(altMatch[1]);
        if (altCand && !/kekys\.com/i.test(altCand)) title = altCand;
      }
    }

    var subMatch = block.match(/<div\s+class="v-item-bottom"[\s\S]*?<span>([\s\S]*?)<\/span>/i);
    var subTitle = subMatch ? _text(subMatch[1]) : '';

    if (id && title) {
      seen[id] = 1;
      items.push({
        id: id,
        title: title,
        englishTitle: title,
        subTitle: subTitle,
        statusText: subTitle,
        cover: cover,
        url: href,
        year: null,
        type: 'anime',
        sourceId: SOURCE_ID
      });
    }
  }

  // 若块匹配没抓到，兜底直接抓所有 /detail/<id>.html 链接
  if (items.length === 0) {
    var linkRegex = /<a[^>]+href="(\/detail\/(\d+)\.html)"[^>]*>([\s\S]*?)<\/a>/gi;
    var lm;
    while ((lm = linkRegex.exec(html)) !== null) {
      var lHref = lm[1];
      var lId = lm[2];
      if (seen[lId]) continue;
      var inner = lm[3];
      var t = _text(inner);
      if (!t || /kekys\.com/i.test(t) || t.length > 80) continue;

      var c = null;
      var imgM = inner.match(/(?:data-original|src)="([^"]+)"/i);
      if (imgM && imgM[1] && imgM[1].indexOf('logo_placeholder') === -1) {
        c = _absUrl(imgM[1], SITE);
      }

      seen[lId] = 1;
      items.push({
        id: lId,
        title: t,
        englishTitle: t,
        subTitle: '',
        statusText: '',
        cover: c,
        url: lHref,
        year: null,
        type: 'anime',
        sourceId: SOURCE_ID
      });
    }
  }

  return items;
}

function getHome(opts) {
  var o = opts || {};
  var page = (o.page && o.page > 0) ? parseInt(o.page, 10) : 1;

  // 频道映射：1电影, 2连续剧, 3动漫, 4综艺纪录, 6短剧
  var channelId = o.channelId || 3;
  var url = page > 1
    ? (SITE + '/channel/' + channelId + '-' + page + '.html')
    : (SITE + '/channel/' + channelId + '.html');

  return _get(url, SITE + '/').then(function (html) {
    var items = _parseCards(html);
    if (items.length > 0) {
      return [{ title: channelId === 3 ? '动漫更新' : '热门更新', items: items }];
    }
    if (page === 1) {
      return _get(SITE + '/', SITE + '/').then(function (homeHtml) {
        var homeItems = _parseCards(homeHtml);
        return homeItems.length ? [{ title: '综合推荐', items: homeItems }] : [];
      });
    }
    return [];
  }).catch(function () {
    return [];
  });
}

function search(query, page, opts) {
  var q = String(query || '').replace(/^\s+|\s+$/g, '');
  if (!q) return Promise.resolve([]);

  var searchUrl = SITE + '/search?k=' + encodeURIComponent(q);
  return _get(searchUrl, SITE + '/').then(function (html) {
    return _parseCards(html);
  }).catch(function () {
    return [];
  });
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

function _parseEpisodesFromDetail(html, vodId) {
  var episodes = [];
  if (!html) return episodes;

  var boxMatch = html.match(/<div\s+class="episode-list-box-main">([\s\S]*?)<\/div>\s*<\/div>\s*<script>/i);
  var containerHtml = boxMatch ? boxMatch[1] : html;

  var listRegex = /<div\s+class="episode-list"[^>]*>([\s\S]*?)<\/div>/gi;
  var lm;
  var firstListHtml = '';
  while ((lm = listRegex.exec(containerHtml)) !== null) {
    if (lm[1] && lm[1].indexOf('/play/') > -1) {
      firstListHtml = lm[1];
      break;
    }
  }
  if (!firstListHtml) firstListHtml = containerHtml;

  var aRegex = /<a\s+href="(\/play\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  var am;
  var idx = 0;
  var seenUrls = {};
  while ((am = aRegex.exec(firstListHtml)) !== null) {
    var playPath = _decodeEntities(am[1]).replace(/^\s+|\s+$/g, '');
    if (!playPath || seenUrls[playPath]) continue;
    seenUrls[playPath] = 1;

    var epLabel = _text(am[2]) || ('第' + (idx + 1) + '集');
    var num = _extractEpNumber(epLabel, idx);

    episodes.push({
      id: String(vodId || '') + '_' + (idx + 1),
      number: num,
      title: epLabel,
      url: playPath
    });
    idx++;
  }

  return episodes;
}

function getDetail(url, opts) {
  var id = _extractVodId(url);
  var detailPath = /^https?:\/\//i.test(String(url || ''))
    ? String(url)
    : (SITE + '/detail/' + id + '.html');

  return _get(detailPath, SITE + '/').then(function (html) {
    var title = '';
    var titleBox = html.match(/<div\s+class="detail-title"[^>]*>([\s\S]*?)<\/div>/i);
    if (titleBox) {
      var strongs = [];
      var sRegex = /<strong[^>]*>([\s\S]*?)<\/strong>/gi;
      var sm;
      while ((sm = sRegex.exec(titleBox[1])) !== null) {
        strongs.push(_text(sm[1]));
      }
      title = strongs[1] || strongs[0] || '';
    }
    if (!title) {
      var hTitle = html.match(/<title>([^<]+)<\/title>/i);
      if (hTitle) title = _text(hTitle[1].split('-')[0]);
    }

    var coverMatch = html.match(/<div\s+class="detail-pic"[\s\S]*?data-original="([^"]+)"/i);
    var cover = coverMatch ? _absUrl(coverMatch[1], SITE) : null;

    var descMatch = html.match(/<div\s+class="detail-desc"[\s\S]*?<p>([\s\S]*?)<\/p>/i);
    var desc = descMatch ? _text(descMatch[1]) : '';

    var isCompleted = /已完结|全\d+[集话]/.test(html);
    var episodes = _parseEpisodesFromDetail(html, id);

    return {
      id: id || String(url || ''),
      title: title || ('影片 ' + id),
      englishTitle: title || ('影片 ' + id),
      subTitle: '',
      url: '/detail/' + id + '.html',
      cover: cover,
      description: desc,
      status: isCompleted ? 'completed' : 'ongoing',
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
  var raw = String(episodeUrl || '').replace(/^\s+|\s+$/g, '');
  if (!raw) return Promise.reject(new Error('可可影视: empty episode url'));

  var playUrl = _absUrl(raw, SITE);
  return _get(playUrl, SITE + '/').then(function (html) {
    var m = html.match(/playSource\s*=\s*\{[\s\S]*?src\s*:\s*["']([^"']+)["']/i)
      || html.match(/(https?:\/\/[^\s"'<>]+\.m3u8[^\s"'<>]*)/i)
      || html.match(/(https?:\/\/[^\s"'<>]+\.mp4[^\s"'<>]*)/i);

    if (!m || !m[1]) {
      throw new Error('可可影视: stream url not found');
    }

    var streamUrl = _decodeEntities(m[1]).replace(/\\u002F/g, '/');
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
