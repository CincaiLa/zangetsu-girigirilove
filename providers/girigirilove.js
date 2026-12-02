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
    version: '1.4.0'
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
    .then(function (r) {
      if (typeof r === 'string') return r;
      if (r && typeof r.body === 'string') return r.body;
      if (r && r.body != null) return String(r.body);
      return '';
    })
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

// 字幕偏好打分：分数越高越优先（简体最高，其次未标明，再其次繁体）
// 返回 { score: number, tag: 'chs' | 'cht' | 'unknown' }
function _detectSubPreference(groupName, epTitle, streamUrl) {
  var combined = [
    String(groupName || ''),
    String(epTitle || ''),
    String(streamUrl || '')
  ].join(' ');

  if (/(?:简体|简中|简字|CHS|GB|SC|simp)/i.test(combined)) {
    return { score: 30, tag: 'chs' };
  }
  if (/(?:繁体|繁中|繁字|CHT|BIG5|TC|trad)/i.test(combined)) {
    return { score: 10, tag: 'cht' };
  }
  if (/(?:^|[\s_\-\[\(（【])简(?:[\s_\-\]\)】）]|$)/.test(combined)) {
    return { score: 30, tag: 'chs' };
  }
  if (/(?:^|[\s_\-\[\(（【])繁(?:[\s_\-\]\)】）]|$)/.test(combined)) {
    return { score: 10, tag: 'cht' };
  }

  return { score: 20, tag: 'unknown' };
}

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

function _formatSourceLabel(tag, groupName, quality) {
  var prefix = '';
  if (tag === 'chs') {
    prefix = '简体';
  } else if (tag === 'cht') {
    prefix = '繁体';
  } else {
    prefix = groupName || '默认';
  }
  if (quality && quality !== 'auto') {
    return prefix + ' · ' + quality;
  }
  return prefix;
}

function _buildSmartEpisodes(info) {
  var playFromRaw = String((info && info.vod_play_from) || '');
  var playUrlRaw = String((info && info.vod_play_url) || '');
  if (!playUrlRaw.trim()) return [];

  var sourcesNames = playFromRaw.split('$$$');
  var groupsRaw = playUrlRaw.split('$$$');
  var vodIdStr = String((info && info.vod_id) || '');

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

      if (!byEpMap[key]) {
        orderedKeys.push(key);
        byEpMap[key] = {
          candidates: []
        };
      }

      byEpMap[key].candidates.push({
        url: streamUrl,
        score: pref.score,
        tag: pref.tag,
        groupName: groupName,
        epIndex: validIdx
      });

      validIdx++;
    }
  }

  var result = [];
  for (var k = 0; k < orderedKeys.length; k++) {
    var epKey = orderedKeys[k];
    var bucket = byEpMap[epKey];
    var cands = bucket.candidates.slice();

    // 简体优先，其次未标明，再其次繁体
    cands.sort(function (a, b) { return b.score - a.score; });

    var deduped = [];
    var seenStreams = {};
    for (var c = 0; c < cands.length; c++) {
      var item = cands[c];
      if (!item.url || seenStreams[item.url]) continue;
      seenStreams[item.url] = 1;
      deduped.push(item);
    }

    if (!deduped.length) continue;

    var primary = deduped[0];
    var streamsParam = deduped.map(function (d) {
      return encodeURIComponent(d.tag + '|' + encodeURIComponent(d.groupName) + '|' + d.url);
    }).join(',');

    var payload = 'ggl://' + encodeURIComponent(primary.url)
      + '?vodId=' + encodeURIComponent(vodIdStr)
      + '&ep=' + encodeURIComponent(String(primary.epIndex))
      + '&streams=' + streamsParam;

    result.push({
      id: epKey,
      number: parseFloat(epKey),
      title: '',
      url: payload,
      streamUrl: primary.url,
      subType: primary.tag
    });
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
    var body = '';
    if (typeof r === 'string') body = r;
    else if (r && typeof r.body === 'string') body = r.body;
    else if (r && r.body != null) body = String(r.body);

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

  var vodId = '';
  var epIndex = 0;
  var streamEntries = [];

  if (raw.indexOf('ggl://') === 0) {
    var rest = raw.slice(6);
    var qIdx = rest.indexOf('?');
    var encUrl = qIdx > -1 ? rest.slice(0, qIdx) : rest;
    var fallbackUrl = decodeURIComponent(encUrl || '');

    if (qIdx > -1) {
      var qs = rest.slice(qIdx + 1).split('&');
      for (var i = 0; i < qs.length; i++) {
        var eqIdx = qs[i].indexOf('=');
        if (eqIdx === -1) continue;
        var key = qs[i].slice(0, eqIdx);
        var val = qs[i].slice(eqIdx + 1);
        if (key === 'vodId') vodId = decodeURIComponent(val || '');
        if (key === 'ep') epIndex = parseInt(decodeURIComponent(val || '0'), 10) || 0;
        if (key === 'streams' && val) {
          var parts = val.split(',');
          for (var p = 0; p < parts.length; p++) {
            var decodedPack = decodeURIComponent(parts[p] || '');
            var segs = decodedPack.split('|');
            if (segs.length >= 3) {
              streamEntries.push({
                tag: segs[0] || 'unknown',
                groupName: decodeURIComponent(segs[1] || ''),
                url: decodeURIComponent(segs.slice(2).join('|') || '')
              });
            }
          }
        }
      }
    }

    if (!streamEntries.length && fallbackUrl) {
      streamEntries.push({ tag: 'unknown', groupName: '', url: fallbackUrl });
    }
  } else if (/^https?:\/\//i.test(raw) && /\.(?:m3u8|mp4)(\?|$)/i.test(raw)) {
    streamEntries.push({ tag: 'unknown', groupName: '', url: raw });
  }

  var ensureEntries = function () {
    if (streamEntries.length) return Promise.resolve(streamEntries);
    if (!vodId) return Promise.reject(new Error('GirigiriLove: missing stream url and vodId'));

    return _getJson(
      API_BASE + '/get_detail?vod_id=' + encodeURIComponent(vodId) + '&user_id=',
      SITE + '/detail/' + vodId
    ).then(function (json) {
      var info = (json && json.info) || {};
      var eps = _buildSmartEpisodes(info);
      var picked = eps[epIndex] || eps[0];
      if (!picked || !picked.url) {
        throw new Error('GirigiriLove: no stream url in get_detail');
      }
      return getVideoSources(picked.url);
    });
  };

  return ensureEntries().then(function (entries) {
    if (Array.isArray(entries) && entries.length && entries[0] && entries[0].url && !entries[0].tag) {
      return entries;
    }

    var tasks = entries.map(function (entry) {
      var streamUrl = entry.url;
      var originMatch = String(streamUrl).match(/^(https?:\/\/[^/]+)/i);
      var streamOrigin = originMatch ? originMatch[1] : SITE;
      var hdrs = {
        'User-Agent': UA,
        'Referer': SITE + '/',
        'Origin': SITE
      };

      return _expandHlsVariants(streamUrl, hdrs).then(function (list) {
        return list.map(function (v) {
          var label = _formatSourceLabel(entry.tag, entry.groupName, v.quality);
          var outItem = {
            url: v.url,
            quality: label,
            container: v.container,
            headers: v.headers
          };
          if (streamOrigin !== SITE) {
            outItem.altHeaders = {
              'User-Agent': UA,
              'Referer': streamOrigin + '/',
              'Origin': streamOrigin
            };
          }
          return outItem;
        });
      });
    });

    return Promise.all(tasks).then(function (nested) {
      var all = [];
      for (var i = 0; i < nested.length; i++) {
        for (var j = 0; j < nested[i].length; j++) {
          all.push(nested[i][j]);
        }
      }
      return all;
    });
  });
}
