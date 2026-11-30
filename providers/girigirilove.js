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
    version: '1.2.0'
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

// 解析 vod_play_from 与 vod_play_url（支持多源 $$$ 和多集 #，单集格式 "标题$链接" 或直接 "链接"）
function _parsePlayGroups(info) {
  var playFromRaw = String((info && info.vod_play_from) || '');
  var playUrlRaw = String((info && info.vod_play_url) || '');
  if (!playUrlRaw.trim()) return [];

  var sourcesNames = playFromRaw.split('$$$');
  var groupsRaw = playUrlRaw.split('$$$');
  var groups = [];

  for (var g = 0; g < groupsRaw.length; g++) {
    var groupName = _text(sourcesNames[g]) || ('线路' + (g + 1));
    var epParts = String(groupsRaw[g] || '').split('#');
    var episodes = [];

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
      if (!epTitle) {
        epTitle = epParts.length === 1 ? '正片' : ('第' + (episodes.length + 1) + '集');
      }

      var numMatch = epTitle.match(/(\d+(?:\.\d+)?)/);
      var epNum = numMatch ? parseFloat(numMatch[1]) : (episodes.length + 1);
      var displayTitle = groupsRaw.length > 1
        ? ('[' + groupName + '] ' + epTitle)
        : epTitle;

      // 将播放直链与线路/集数编码进 episodeUrl，供 getVideoSources 直接解析或兜底重取
      var payload = 'ggl://' + encodeURIComponent(streamUrl)
        + '?vodId=' + encodeURIComponent(String((info && info.vod_id) || ''))
        + '&group=' + encodeURIComponent(groupName)
        + '&ep=' + encodeURIComponent(String(episodes.length));

      episodes.push({
        id: String(g) + '_' + String(episodes.length),
        number: epNum,
        title: displayTitle,
        url: payload,
        streamUrl: streamUrl
      });
    }

    if (episodes.length) {
      groups.push({ name: groupName, episodes: episodes });
    }
  }

  return groups;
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

    var groups = _parsePlayGroups(info);
    // 默认合并所有播放线路的剧集；若只有一条线路则直接输出该线路剧集
    var episodes = [];
    for (var g = 0; g < groups.length; g++) {
      for (var i = 0; i < groups[g].episodes.length; i++) {
        episodes.push(groups[g].episodes[i]);
      }
    }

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
      var groups = _parsePlayGroups(info);
      var allEps = [];
      for (var g = 0; g < groups.length; g++) {
        for (var k = 0; k < groups[g].episodes.length; k++) {
          allEps.push(groups[g].episodes[k]);
        }
      }
      var picked = allEps[epIndex] || allEps[0];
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
      // 若带主站 Referer 请求 m3u8 失败或只有 auto，顺便附带流域名 Referer 备用头供播放器尝试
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
