// GirigiriLove — anime source for the Zangetsu provider repo (ani.girigirilove.com).

var SOURCE_ID = (typeof __SOURCE_ID !== 'undefined' && __SOURCE_ID)
  ? String(__SOURCE_ID) : 'girigirilove';

var SITE = 'https://ani.girigirilove.com';
var IMG_HOST = 'https://jpg.girigirilove.com';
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
    version: '1.3.0'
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

function _coverUrl(rawPic) {
  var s = String(rawPic || '').trim();
  if (!s) return null;
  if (/^https?:\/\//i.test(s)) return s;
  if (/^\/\//.test(s)) return 'https:' + s;
  return _absUrl(s, IMG_HOST);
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
  if (json.info) {
    if (Array.isArray(json.info.rows)) return json.info.rows;
    if (Array.isArray(json.info.list)) return json.info.list;
  }
  if (Array.isArray(json.rows)) return json.rows;
  if (Array.isArray(json.list)) return json.list;
  if (json.data) {
    if (Array.isArray(json.data)) return json.data;
    if (Array.isArray(json.data.rows)) return json.data.rows;
    if (Array.isArray(json.data.list)) return json.data.list;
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
    item.vod_remarks || item.vod_sub || item.vod_en || item.sub_title || ''
  );
  var rawCover = item.vod_pic || item.pic || item.cover || item.image || item.img || item.poster || '';
  var year = item.vod_year || item.year || null;

  return {
    id: id || title,
    title: title || ('番剧 ' + id),
    englishTitle: title || ('番剧 ' + id),
    subTitle: subTitle,
    statusText: subTitle,
    cover: _coverUrl(rawCover),
    url: id ? ('/detail/' + id) : '',
    year: year ? String(year) : null,
    type: 'anime',
    sourceId: SOURCE_ID
  };
}

// 字幕偏好打分：分数越高越优先（简体最高，其次繁体，未明确标注居中）
// 返回 { score: number, tag: 'chs' | 'cht' | 'unknown' }
function _detectSubPreference(groupName, epTitle, streamUrl) {
  var combined = [
    String(groupName || ''),
    String(epTitle || ''),
    String(streamUrl || '')
  ].join(' ');

  // 显式简体标识
  if (/(?:简体|简中|简字|CHS|GB|SC|simp)/i.test(combined)) {
    return { score: 30, tag: 'chs' };
  }
  // 显式繁体标识
  if (/(?:繁体|繁中|繁字|CHT|BIG5|TC|trad)/i.test(combined)) {
    return { score: 10, tag: 'cht' };
  }
  // 单个“简”或“繁”词边界/常见后缀匹配
  if (/(?:^|[\s_\-\[\(（【])简(?:[\s_\-\]\)】）]|$)/.test(combined)) {
    return { score: 30, tag: 'chs' };
  }
  if (/(?:^|[\s_\-\[\(（【])繁(?:[\s_\-\]\)】）]|$)/.test(combined)) {
    return { score: 10, tag: 'cht' };
  }

  return { score: 20, tag: 'unknown' };
}

// 从剧集标题里提取集数（例如 "01"、"第07集"、"EP.08" -> 7）
function _extractEpisodeNumber(epTitle, fallbackIndex) {
  var s = String(epTitle || '');
  var m = s.match(/第\s*(\d+(?:\.\d+)?)\s*[集话話]/i)
    || s.match(/\b(?:ep|episode)\s*0*(\d+(?:\.\d+)?)\b/i)
    || s.match(/(?:^|[^\d])0*(\d+(?:\.\d+)?)(?:[^\d]|$)/);
  if (m && m[1]) {
    var num = parseFloat(m[1]);
    if (!isNaN(num)) return num;
  }
  return fallbackIndex + 1;
}

// 将多线路剧集按“集数”合并：同集数优先简体（score 更高），无简体则用繁体；
// 后续若新增该集简体源，再次拉取详情时会自动覆盖为简体。
function _buildSmartEpisodes(info) {
  var playFromRaw = String((info && info.vod_play_from) || '');
  var playUrlRaw = String((info && info.vod_play_url) || '');
  if (!playUrlRaw.trim()) return [];

  var sourcesNames = playFromRaw.split('$$$');
  var groupsRaw = playUrlRaw.split('$$$');
  var vodIdStr = String((info && info.vod_id) || '');

  // key -> { prefScore, tag, ep }
  var byEpMap = {};
  var orderedKeys = [];

  for (var g = 0; g < groupsRaw.length; g++) {
    var groupName = _text(sourcesNames[g]) || ('线路' + (g + 1));
    var epParts = String(groupsRaw[g] || '').split('#');
    var validIdx = 0;

    for (var i = 0; i < epParts.length; i++) {
      var part = String(epParts[i] || '').trim();
      if (!part) continue;

      var epTitle = '';
      var streamUrl = '';
      var dollarIdx = part.indexOf('$');
      if (dollarIdx > -1) {
        epTitle = _text(part.substring(0, dollarIdx));
        streamUrl = part.substring(dollarIdx + 1).trim();
      } else {
        streamUrl = part;
      }

      if (!streamUrl) continue;

      var epNum = _extractEpisodeNumber(epTitle, validIdx);
      if (!epTitle) {
        epTitle = epParts.length === 1 ? '正片' : ('第' + epNum + '集');
      }

      var pref = _detectSubPreference(groupName, epTitle, streamUrl);
      var key = String(epNum);

      // 携带 groupName 与 epIndex，便于 getVideoSources 在直链失效时按同一线路重取
      var payload = 'ggl://' + encodeURIComponent(streamUrl)
        + '?vodId=' + encodeURIComponent(vodIdStr)
        + '&group=' + encodeURIComponent(groupName)
        + '&ep=' + encodeURIComponent(String(validIdx));

      // 在 _buildSmartEpisodes 里生成 candidate 时：
      var candidate = {
        id: key + '_' + pref.tag,
        number: epNum,
        // 设为空字符串 "" 可测试客户端是否保留元数据单集标题；
        // 若客户端改回显示集号，可改为 epTitle 或 ('第' + epNum + '集')
        title: '',
        url: payload,
        streamUrl: streamUrl,
        subType: pref.tag
      };

      if (!byEpMap[key]) {
        orderedKeys.push(key);
        byEpMap[key] = {
          score: pref.score,
          ep: candidate
        };
      } else if (pref.score > byEpMap[key].score) {
        // 发现更高优先级（例如简体）的同一集数，直接替换
        byEpMap[key] = {
          score: pref.score,
          ep: candidate
        };
      }

      validIdx++;
    }
  }

  var result = [];
  for (var k = 0; k < orderedKeys.length; k++) {
    result.push(byEpMap[orderedKeys[k]].ep);
  }
  result.sort(function (a, b) { return a.number - b.number; });
  return result;
}

function _extractVodId(raw) {
  var s = String(raw || '').trim();
  var m = s.match(/\/detail\/(\d+)/) || s.match(/[?&]vod_id=(\d+)/) || s.match(/^(\d+)$/);
  return m ? m[1] : s;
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
  var id = _extractVodId(url);
  if (!id) {
    return Promise.resolve({
      id: '',
      title: '',
      englishTitle: '',
      url: String(url || ''),
      cover: null,
      description: '',
      status: 'unknown',
      genres: [],
      studios: [],
      type: 'anime',
      sourceId: SOURCE_ID,
      episodes: [],
      year: null
    });
  }

  var apiUrl = API_BASE + '/get_detail?vod_id=' + encodeURIComponent(id) + '&user_id=';
  return _getJson(apiUrl, SITE + '/detail/' + id).then(function (json) {
    var info = (json && json.info && typeof json.info === 'object') ? json.info : {};
    var title = _text(info.vod_name || info.title || ('番剧 ' + id));
    var blurb = _text(info.vod_blurb || info.vod_content || '');
    var genres = String(info.vod_class || '')
      .split(/[,，/、]+/)
      .map(function (s) { return _text(s); })
      .filter(function (s) { return !!s; });

    var episodes = _buildSmartEpisodes(info);

    var statusText = 'unknown';
    if (String(info.vod_remarks || '').indexOf('完结') > -1 || Number(info.vod_isend) === 1) {
      statusText = 'completed';
    } else if (info.vod_remarks) {
      statusText = 'ongoing';
    }

    return {
      id: String(info.vod_id || id),
      title: title,
      englishTitle: title,
      subTitle: _text(info.vod_remarks || info.vod_sub || ''),
      url: '/detail/' + id,
      cover: _coverUrl(info.vod_pic || info.vod_pic_thumb),
      description: blurb,
      status: statusText,
      genres: genres,
      studios: [],
      type: 'anime',
      sourceId: SOURCE_ID,
      episodes: episodes,
      year: info.vod_year ? String(info.vod_year) : null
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
  var raw = String(episodeUrl || '').trim();
  if (!raw) return Promise.reject(new Error('GirigiriLove: empty episode url'));

  var directUrl = '';
  var vodId = '';
  var epIndex = 0;

  if (raw.indexOf('ggl://') === 0) {
    var rest = raw.slice(6);
    var qIdx = rest.indexOf('?');
    var encUrl = qIdx > -1 ? rest.slice(0, qIdx) : rest;
    directUrl = decodeURIComponent(encUrl || '');
    if (qIdx > -1) {
      var qs = rest.slice(qIdx + 1).split('&');
      for (var i = 0; i < qs.length; i++) {
        var kv = qs[i].split('=');
        if (kv[0] === 'vodId') vodId = decodeURIComponent(kv[1] || '');
        if (kv[0] === 'ep') epIndex = parseInt(decodeURIComponent(kv[1] || '0'), 10) || 0;
      }
    }
  } else if (/^https?:\/\//i.test(raw) && /\.(?:m3u8|mp4)(\?|$)/i.test(raw)) {
    directUrl = raw;
  }

  var resolveFromDetail = function () {
    if (!vodId) return Promise.reject(new Error('GirigiriLove: missing stream url and vodId'));
    return _getJson(
      API_BASE + '/get_detail?vod_id=' + encodeURIComponent(vodId) + '&user_id=',
      SITE + '/detail/' + vodId
    ).then(function (json) {
      var info = (json && json.info) || {};
      var eps = _buildSmartEpisodes(info);
      var picked = eps[epIndex] || eps[0];
      if (!picked || !picked.streamUrl) {
        throw new Error('GirigiriLove: no stream url in get_detail');
      }
      return picked.streamUrl;
    });
  };

  var promiseUrl = directUrl ? Promise.resolve(directUrl) : resolveFromDetail();

  return promiseUrl.then(function (streamUrl) {
    var originMatch = String(streamUrl).match(/^(https?:\/\/[^/]+)/i);
    var streamOrigin = originMatch ? originMatch[1] : SITE;
    var hdrs = {
      'User-Agent': UA,
      'Referer': SITE + '/',
      'Origin': SITE
    };
    return _expandHlsVariants(streamUrl, hdrs).then(function (list) {
      if (list && list.length && streamOrigin !== SITE) {
        list[0].altHeaders = {
          'User-Agent': UA,
          'Referer': streamOrigin + '/',
          'Origin': streamOrigin
        };
      }
      return list;
    });
  });
}
