// 可可影视 — Zangetsu provider (带诊断输出版)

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
    version: '1.0.1'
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

function _isNoiseTitle(t) {
  if (!t) return true;
  var s = String(t).replace(/^\s+|\s+$/g, '');
  if (!s || s.length > 80) return true;
  if (/kekys\.com|kkys|可可影视|立即播放|查看更多|首页|电影|连续剧|动漫|综艺|短剧|今日更新|排行榜|留言求片|下载APP/i.test(s)) {
    return true;
  }
  return false;
}

function _makeDebugItem(tag, html) {
  var len = html ? String(html).length : 0;
  var titleM = html && String(html).match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  var pageTitle = titleM ? _text(titleM[1]).slice(0, 30) : '无title';
  var detailCount = html ? (String(html).match(/\/detail\/\d+\.html/gi) || []).length : 0;
  return {
    id: 'debug_' + tag,
    title: '[' + tag + '] 长度:' + len + ' 详情链:' + detailCount + ' (' + pageTitle + ')',
    englishTitle: tag,
    subTitle: '调试信息',
    statusText: 'len=' + len,
    cover: null,
    url: '/detail/54478.html',
    year: null,
    type: 'anime',
    sourceId: SOURCE_ID
  };
}

function _parseSearchCards(html) {
  var items = [];
  if (!html) return items;

  var seen = {};
  var itemRegex = /<a\s+href=["'](\/detail\/(\d+)\.html)["'][^>]*class=["'][^"']*search-result-item[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi;
  var m;
  while ((m = itemRegex.exec(html)) !== null) {
    var href = m[1];
    var id = m[2];
    var block = m[3];
    if (!id || seen[id]) continue;

    var title = '';
    var titleMatch = block.match(/<div\s+class=["'][^"']*title[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
    if (titleMatch && titleMatch[1]) {
      title = _text(titleMatch[1]);
    }
    if (!title) {
      var altMatch = block.match(/<img[^>]+alt=["']([^"']+)["']/i);
      if (altMatch && altMatch[1]) title = _text(altMatch[1]);
    }

    var cover = null;
    var picMatches = block.match(/data-original=["']([^"']+)["']/gi) || [];
    for (var i = 0; i < picMatches.length; i++) {
      var uMatch = picMatches[i].match(/data-original=["']([^"']+)["']/i);
      if (uMatch && uMatch[1] && uMatch[1].indexOf('logo_placeholder') === -1) {
        cover = _absUrl(uMatch[1], SITE);
        break;
      }
    }

    var catMatch = block.match(/<div\s+class=["']search-result-item-header["'][^>]*>[\s\S]*?<div>([\s\S]*?)<\/div>/i);
    var subTitle = catMatch ? _text(catMatch[1]) : '';

    if (title && !_isNoiseTitle(title)) {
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

  return items;
}

function _parseGeneralCards(html) {
  var searchStyle = _parseSearchCards(html);
  if (searchStyle.length > 0) return searchStyle;

  var items = [];
  if (!html) return items;

  var seen = {};
  var linkRegex = /href=["'](\/detail\/(\d+)\.html)["']/gi;
  var m;
  while ((m = linkRegex.exec(html)) !== null) {
    var href = m[1];
    var id = m[2];
    if (seen[id]) continue;

    var start = Math.max(0, m.index - 800);
    var end = Math.min(html.length, m.index + 1200);
    var snippet = html.slice(start, end);

    var cover = null;
    var picMatches = snippet.match(/(?:data-original|data-src|src)=["']([^"']+)["']/gi) || [];
    for (var i = 0; i < picMatches.length; i++) {
      var uMatch = picMatches[i].match(/=["']([^"']+)["']/);
      if (uMatch && uMatch[1]) {
        var u = uMatch[1];
        if (
          u.indexOf('logo_placeholder') === -1 &&
          u.indexOf('loading.png') === -1 &&
          u.indexOf('avatar.png') === -1 &&
          u.indexOf('favicon.ico') === -1 &&
          u.indexOf('logo.png') === -1 &&
          u.indexOf('logo_horizontal.png') === -1
        ) {
          cover = _absUrl(u, SITE);
          break;
        }
      }
    }

    var title = '';
    var titleRegex = /<div\s+class=["'][^"']*(?:v-item-title|title)[^"']*["'][^>]*>([\s\S]*?)<\/div>/gi;
    var tm;
    while ((tm = titleRegex.exec(snippet)) !== null) {
      var cand = _text(tm[1]);
      if (!_isNoiseTitle(cand)) {
        title = cand;
        break;
      }
    }
    if (!title) {
      var altMatches = snippet.match(/alt=["']([^"']+)["']/gi) || [];
      for (var a = 0; a < altMatches.length; a++) {
        var am = altMatches[a].match(/alt=["']([^"']+)["']/i);
        if (am && am[1]) {
          var altCand = _text(am[1]);
          if (!_isNoiseTitle(altCand)) {
            title = altCand;
            break;
          }
        }
      }
    }

    var subMatch = snippet.match(/<div\s+class=["']v-item-bottom["'][^>]*>[\s\S]*?<span>([\s\S]*?)<\/span>/i);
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

  return items;
}

function getHome(opts) {
  var o = opts || {};
  var page = (o.page && o.page > 0) ? parseInt(o.page, 10) : 1;

  if (page > 1) {
    return _get(SITE + '/channel/3-' + page + '.html', SITE + '/').then(function (html) {
      var items = _parseGeneralCards(html);
      return items.length ? [{ title: '更多更新', items: items }] : [];
    });
  }

  return _get(SITE + '/', SITE + '/').then(function (homeHtml) {
    var items = _parseGeneralCards(homeHtml);
    if (items.length > 0) {
      return [{ title: '热门影视', items: items }];
    }
    return _get(SITE + '/channel/3.html', SITE + '/').then(function (aniHtml) {
      var aniItems = _parseGeneralCards(aniHtml);
      if (aniItems.length > 0) {
        return [{ title: '动漫更新', items: aniItems }];
      }
      return [{
        title: '调试输出',
        items: [_makeDebugItem('HOME', homeHtml), _makeDebugItem('CH3', aniHtml)]
      }];
    });
  }).catch(function () {
    return [];
  });
}

function search(query, page, opts) {
  var q = String(query || '').replace(/^\s+|\s+$/g, '');
  var p = (page && page > 0) ? parseInt(page, 10) : 1;
  if (!q) return Promise.resolve([]);

  return _get(SITE + '/', SITE + '/').then(function (homeHtml) {
    var tMatch = homeHtml && homeHtml.match(/name=["']t["'][^>]*value=["']([^"']+)["']/i);
    var tParam = (tMatch && tMatch[1]) ? ('&t=' + encodeURIComponent(tMatch[1])) : '';
    var pageParam = p > 1 ? ('&page=' + p) : '';
    var searchUrl = SITE + '/search?k=' + encodeURIComponent(q) + pageParam + tParam;

    return _get(searchUrl, SITE + '/').then(function (html) {
      var list = _parseSearchCards(html);
      if (list.length > 0) return list;
      if (tParam) {
        var fallbackUrl = SITE + '/search?k=' + encodeURIComponent(q) + pageParam;
        return _get(fallbackUrl, SITE + '/').then(function (fbHtml) {
          var fbList = _parseGeneralCards(fbHtml);
          return fbList.length ? fbList : [_makeDebugItem('SEARCH', fbHtml || html)];
        });
      }
      var genList = _parseGeneralCards(html);
      return genList.length ? genList : [_makeDebugItem('SEARCH', html)];
    });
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
