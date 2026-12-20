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
    version: '1.0.7'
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
  if (/^(?:更新至\d+[话集]|全\d+[话集](?:,已完结)?|HD高清|未更新|\d+(?:\.\d+)?分)$/i.test(s)) {
    return true;
  }
  if (/lmm21|路漫漫|首页|电影|连续剧|动漫|综艺|短剧|排行榜|留言|下载|查看更多|立即播放|最新番剧|热门影片|影片专题|今日更新/i.test(s)) {
    return true;
  }
  return false;
}

function _parseVideoBoxItems(html) {
  var items = [];
  if (!html) return items;

  var seen = {};
  var startRegex = /<div\s+class=["'][^"']*video-img-box[^"']*["'][^>]*>/gi;
  var m;
  while ((m = startRegex.exec(html)) !== null) {
    var block = html.slice(m.index, Math.min(html.length, m.index + 1600));
    var hrefM = block.match(/href=["'](\/detail\/\d+\.html)["']/i);
    if (!hrefM || !hrefM[1]) continue;

    var href = _decodeEntities(hrefM[1]).replace(/^\s+|\s+$/g, '');
    if (seen[href]) continue;

    var title = '';
    var hTitleM = block.match(/<h6[^>]*class=["'][^"']*title[^"']*["'][^>]*>([\s\S]*?)<\/h6>/i);
    if (hTitleM && hTitleM[1]) {
      title = _text(hTitleM[1]);
    }
    if (!title || _isNoiseTitle(title)) continue;

    var cover = null;
    var dataSrcM = block.match(/data-src=["']([^"']+)["']/i);
    if (dataSrcM && dataSrcM[1] && dataSrcM[1].indexOf('placeholder-') === -1) {
      cover = _absUrl(dataSrcM[1], SITE);
    }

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

  return items;
}

function _parseFallbackDetailItems(html) {
  var items = [];
  if (!html) return items;

  var seen = {};
  var linkRegex = /<a[^>]+href=["'](\/detail\/\d+\.html)["'][^>]*>([\s\S]*?)<\/a>/gi;
  var m;
  while ((m = linkRegex.exec(html)) !== null) {
    var href = _decodeEntities(m[1]).replace(/^\s+|\s+$/g, '');
    if (seen[href]) continue;

    var start = Math.max(0, m.index - 500);
    var end = Math.min(html.length, m.index + 800);
    var snippet = html.slice(start, end);

    var title = '';
    var hTitleM = snippet.match(/<h6[^>]*class=["'][^"']*title[^"']*["'][^>]*>([\s\S]*?)<\/h6>/i);
    if (hTitleM && hTitleM[1]) {
      title = _text(hTitleM[1]);
    }
    if (!title) {
      var cand = _text(m[2]);
      if (cand && !_isNoiseTitle(cand)) title = cand;
    }
    if (!title || _isNoiseTitle(title)) continue;

    var cover = null;
    var picM = snippet.match(/data-src=["']([^"']+)["']/i)
      || snippet.match(/<img[^>]+src=["']([^"']+)["']/i);
    if (picM && picM[1]) {
      var u = picM[1];
      if (u.indexOf('placeholder-') === -1 && u.indexOf('logo.png') === -1) {
        cover = _absUrl(u, SITE);
      }
    }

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

function _parseItems(html) {
  var list = _parseVideoBoxItems(html);
  if (list.length > 0) return list;
  return _parseFallbackDetailItems(html);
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

  var pageQuery = p > 1 ? ('&page=' + p) : '';
  var candidates = [
    SITE + '/vod/search.html?wd=' + encodeURIComponent(q) + pageQuery,
    SITE + '/index.php/vod/search.html?wd=' + encodeURIComponent(q) + pageQuery,
    SITE + '/search.html?wd=' + encodeURIComponent(q) + pageQuery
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

function _collectEpisodesFromHtml(html) {
  var episodes = [];
  var seenHref = {};
  var scopes = [];

  // 1. 优先提取所有 scroll-content 选集块
  var scrollRegex = /<div[^>]*class=["'][^"']*scroll-content[^"']*["'][^>]*>([\s\S]*?)<\/div>/gi;
  var sm;
  while ((sm = scrollRegex.exec(html)) !== null) {
    if (sm[1] && sm[1].indexOf('/play/') !== -1) {
      scopes.push(sm[1]);
    }
  }

  // 2. 兜底：若结构变化，再尝试 playlist 容器
  if (!scopes.length) {
    var plRegex = /<div[^>]*class=["'][^"']*playlist[^"']*["'][^>]*>([\s\S]*?)<\/section>/gi;
    var pm;
    while ((pm = plRegex.exec(html)) !== null) {
      if (pm[1] && pm[1].indexOf('/play/') !== -1) {
        scopes.push(pm[1]);
      }
    }
  }

  // 3. 最终兜底：整页匹配 /play/数字_数字_数字.html
  if (!scopes.length) {
    scopes.push(html);
  }

  var idx = 0;
  for (var s = 0; s < scopes.length; s++) {
    var epRegex = /<a[^>]+href=["'](\/play\/\d+_\d+_\d+\.html)["'][^>]*>([\s\S]*?)<\/a>/gi;
    var em;
    while ((em = epRegex.exec(scopes[s])) !== null) {
      var epHref = _absUrl(_decodeEntities(em[1]), SITE);
      if (!epHref || seenHref[epHref]) continue;
      seenHref[epHref] = 1;

      var epTitle = _text(em[2]) || ('第' + (idx + 1) + '集');
      episodes.push({
        id: String(idx + 1),
        number: _extractEpNumber(epTitle, idx),
        title: epTitle,
        url: epHref
      });
      idx++;
    }
  }

  return episodes;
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

    var subTitle = '';
    var h2 = html.match(/<h2[^>]*class=["'][^"']*video-subtitle[^"']*["'][^>]*>([\s\S]*?)<\/h2>/i);
    if (h2 && h2[1]) subTitle = _text(h2[1]);

    var cover = null;
    var picBox = html.match(/<div\s+class=["']module-item-pic["'][^>]*>([\s\S]*?)<\/div>/i);
    var imgScope = (picBox && picBox[1]) ? picBox[1] : html;
    var imgMatch = imgScope.match(/data-src=["']([^"']+)["']/i)
      || imgScope.match(/<img[^>]+src=["']([^"']+)["']/i);
    if (imgMatch && imgMatch[1] && imgMatch[1].indexOf('placeholder-') === -1) {
      cover = _absUrl(imgMatch[1], SITE);
    }

    var desc = '';
    var descM = html.match(/<span\s+class=["']content-text[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
    if (descM && descM[1]) desc = _text(descM[1]);

    var year = null;
    var yearM = html.match(/\/year\/(\d{4})\.html/i) || html.match(/上市于\s*(\d{4})/);
    if (yearM && yearM[1]) year = parseInt(yearM[1], 10);

    var genres = [];
    var classRegex = /\/vod\/show\/class\/[^/]+\/id\/\d+\.html[^>]*><span>([^<]+)<\/span>/gi;
    var cm;
    while ((cm = classRegex.exec(html)) !== null) {
      var g = _text(cm[1]);
      if (g && genres.indexOf(g) === -1) genres.push(g);
    }

    var episodes = _collectEpisodesFromHtml(html);

    return {
      id: pageUrl,
      title: title || '未知片名',
      englishTitle: title || '未知片名',
      subTitle: subTitle,
      url: pageUrl,
      cover: cover,
      description: desc,
      status: 'unknown',
      genres: genres,
      studios: [],
      type: 'anime',
      sourceId: SOURCE_ID,
      episodes: episodes,
      year: year
    };
  });
}

function getEpisodes(url, opts) {
  return getDetail(url, opts).then(function (d) {
    return (d && d.episodes) || [];
  });
}

function _b64DecodeSimple(str) {
  var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  var s = String(str || '').replace(/[^A-Za-z0-9\+\/=]/g, '');
  var out = '';
  var i = 0;
  while (i < s.length) {
    var e1 = chars.indexOf(s.charAt(i++));
    var e2 = chars.indexOf(s.charAt(i++));
    var c3 = s.charAt(i++);
    var c4 = s.charAt(i++);
    var e3 = c3 === '=' ? 64 : chars.indexOf(c3);
    var e4 = c4 === '=' ? 64 : chars.indexOf(c4);
    if (e1 < 0 || e2 < 0) break;
    out += String.fromCharCode((e1 << 2) | (e2 >> 4));
    if (e3 < 64 && e3 >= 0) {
      out += String.fromCharCode(((e2 & 15) << 4) | (e3 >> 2));
    }
    if (e4 < 64 && e4 >= 0) {
      out += String.fromCharCode(((e3 & 3) << 6) | e4);
    }
  }
  return out;
}

function _extractStreamFromText(text) {
  var raw = String(text || '');
  if (!raw) return '';

  var cleaned = _decodeEntities(raw)
    .replace(/\\\//g, '/')
    .replace(/\\u002F/gi, '/')
    .replace(/\\u003A/gi, ':')
    .replace(/\\u003F/gi, '?')
    .replace(/\\u0026/gi, '&')
    .replace(/\\u003D/gi, '=');

  var m = cleaned.match(/["']?(?:url|src|play_url|video_url|m3u8)["']?\s*[:=]\s*["'](https?:\/\/[^"'\s<>]+\.(?:m3u8|mp4)[^"'\s<>]*)["']/i)
    || cleaned.match(/(https?:\/\/[^\s"'<>\\]+\.m3u8[^\s"'<>\\]*)/i)
    || cleaned.match(/(https?:\/\/[^\s"'<>\\]+\.mp4[^\s"'<>\\]*)/i);

  if (m && m[1]) {
    return m[1].replace(/^\s+|\s+$/g, '');
  }
  return '';
}

function getVideoSources(episodeUrl) {
  var playUrl = _absUrl(episodeUrl, SITE);
  if (!playUrl) return Promise.reject(new Error('LMM21: empty episode url'));

  return _get(playUrl, SITE + '/').then(function (html) {
    var direct = _extractStreamFromText(html);
    if (direct) {
      var isDirectHls = /\.m3u8(\?|$)/i.test(direct);
      return [{
        url: direct,
        quality: 'auto',
        container: isDirectHls ? 'hls' : 'mp4',
        headers: {
          'User-Agent': UA,
          'Referer': playUrl
        }
      }];
    }

    var playerM = html.match(/player_[a-zA-Z0-9_]+\s*=\s*(\{[\s\S]*?\})\s*;?/i);
    if (!playerM || !playerM[1]) {
      throw new Error('LMM21: player_aaaa not found');
    }

    var block = playerM[1];
    var urlM = block.match(/["']url["']\s*:\s*["']([^"']*)["']/i);
    var fromM = block.match(/["']from["']\s*:\s*["']([^"']*)["']/i);
    var encM = block.match(/["']encrypt["']\s*:\s*["']?(\d+)["']?/i);

    var playUrlVal = urlM && urlM[1] ? urlM[1].replace(/\\\//g, '/') : '';
    var playFrom = fromM && fromM[1] ? fromM[1] : 'vxdev';
    var encrypt = encM && encM[1] ? String(encM[1]) : '0';

    if (!playUrlVal) {
      throw new Error('LMM21: empty play url in player_aaaa');
    }

    try {
      if (encrypt === '1') {
        playUrlVal = decodeURIComponent(playUrlVal);
      } else if (encrypt === '2') {
        playUrlVal = decodeURIComponent(_b64DecodeSimple(playUrlVal));
      }
    } catch (e) {}

    var boxUrl = 'https://yun.92cj.com/yunbox/?type=' + encodeURIComponent(playFrom)
      + '&vid=' + encodeURIComponent(playUrlVal)
      + '&referer=' + encodeURIComponent(playUrl);

    return _get(boxUrl, playUrl).then(function (boxHtml) {
      var streamUrl = _extractStreamFromText(boxHtml);
      if (!streamUrl) {
        throw new Error('LMM21: yunbox requires webview (no direct stream in HTML)');
      }

      var isHls = /\.m3u8(\?|$)/i.test(streamUrl);
      return [{
        url: streamUrl,
        quality: 'auto',
        container: isHls ? 'hls' : 'mp4',
        headers: {
          'User-Agent': UA,
          'Referer': boxUrl
        }
      }];
    });
  });
}
