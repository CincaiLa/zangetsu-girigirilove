// 路漫漫 — anime source for the Zangetsu provider repo (www.lmm21.com).

var SOURCE_ID = (typeof __SOURCE_ID !== 'undefined' && __SOURCE_ID)
  ? String(__SOURCE_ID) : 'lmm21';

var SITE = 'https://www.lmm21.com';
var UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
  + '(KHTML, like Gecko) Chrome/124.0 Safari/537.36';

function getInfo() {
  return {
    name: '路漫漫',
    lang: 'zh',
    baseUrl: SITE,
    logo: SITE + '/favicon.ico',
    type: 'anime',
    version: '1.0.0'
  };
}

function _get(url, ref) {
  return fetch(url, {
    headers: { 'User-Agent': UA, 'Referer': ref || SITE + '/' },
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

function _text(s) {
  var raw = String(s || '').replace(/<[^>]*>/g, ' ');
  if (typeof htmlText === 'function') raw = htmlText(raw);
  return raw.replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ').trim();
}

function _absUrl(u) {
  var s = String(u || '').replace(/&amp;/g, '&').trim();
  if (!s || /^data:/i.test(s)) return null;
  if (/^https?:\/\//i.test(s)) return s;
  if (/^\/\//.test(s)) return 'https:' + s;
  return SITE + '/' + s.replace(/^\/+/, '');
}

function _attr(tag, name) {
  var m = String(tag || '').match(new RegExp('\\s' + name + '\\s*=\\s*["\']([^"\']*)["\']', 'i'));
  return m ? m[1] : '';
}

function _imgSrc(html) {
  var img = String(html || '').match(/<img\b[^>]*>/i);
  if (!img) return null;
  return _absUrl(_attr(img[0], 'data-src') || _attr(img[0], 'data-original') || _attr(img[0], 'src'));
}

function _item(id, title, cover, remarks) {
  return {
    id: id,
    title: title,
    englishTitle: title,
    subTitle: remarks,
    statusText: remarks,
    cover: cover,
    url: '/detail/' + id + '.html',
    year: null,
    type: 'anime',
    sourceId: SOURCE_ID
  };
}

// 每个影片在页面上有两个链接：封面（含角标）和标题，按 id 合并
function _parseList(html) {
  var re = /<a\b[^>]*href=["'](?:https?:\/\/[^"'\/]+)?\/detail\/(\d+)\.html["'][^>]*>([\s\S]*?)<\/a>/gi;
  var map = {};
  var order = [];
  var m;
  while ((m = re.exec(html)) !== null) {
    var id = m[1];
    if (!map[id]) {
      map[id] = { title: '', cover: null, remarks: '' };
      order.push(id);
    }
    var it = map[id];
    var inner = m[2];
    var cover = _imgSrc(inner);
    var bg = inner.match(/data-(?:src|original|bg)=["']([^"']+)["']/i);
    if (!cover && bg) cover = _absUrl(bg[1]);
    if (cover) {
      it.cover = it.cover || cover;
      it.remarks = it.remarks || _text(inner);
    } else if (!it.title) {
      it.title = _text(inner);
    }
    if (!it.title) it.title = _text(_attr(m[0].match(/<a\b[^>]*>/i)[0], 'title'));
  }
  var out = [];
  for (var i = 0; i < order.length; i++) {
    var x = map[order[i]];
    if (x.title) out.push(_item(order[i], x.title, x.cover, x.remarks));
  }
  return out;
}

function _parseSuggest(body) {
  try {
    var json = JSON.parse(body);
    if (!json || !Array.isArray(json.list)) return [];
    return json.list.map(function (v) {
      return _item(String(v.id), _text(v.name), _absUrl(v.pic), '');
    });
  } catch (e) {
    return [];
  }
}

function search(query, page, opts) {
  var q = String(query || '').trim();
  var p = (page && page > 0) ? parseInt(page, 10) : 1;
  if (!q || p > 1) return Promise.resolve([]);
  var wd = encodeURIComponent(q);

  // 1) 苹果CMS 联想接口  2) 搜索页
  return _get(SITE + '/index.php/ajax/suggest?mid=1&limit=30&wd=' + wd).then(function (body) {
    var list = _parseSuggest(body);
    if (list.length) return list;
    return _get(SITE + '/vod/search.html?wd=' + wd).then(function (html) {
      // 只保留标题匹配的结果，避免把推荐栏当成搜索结果
      var key = q.toLowerCase();
      return _parseList(html).filter(function (it) {
        return it.title.toLowerCase().indexOf(key) > -1;
      });
    });
  });
}

function getHome(opts) {
  var page = (opts && opts.page > 0) ? parseInt(opts.page, 10) : 1;
  if (page > 1) return Promise.resolve([]);
  return _get(SITE + '/label/new.html').then(function (html) {
    var items = _parseList(html);
    return items.length ? [{ title: '最新更新', items: items }] : [];
  });
}

function _extractId(raw) {
  var s = String(raw || '').trim();
  var m = s.match(/\/(?:detail|play)\/(\d+)/) || s.match(/^(\d+)$/);
  return m ? m[1] : '';
}

// 同一集的多条线路合并成一个条目
function _parseEpisodes(html, id) {
  var re = new RegExp('<a\\b[^>]*href=["\'](?:https?://[^"\'/]+)?/play/' + id
    + '_(\\d+)_(\\d+)\\.html["\'][^>]*>([\\s\\S]*?)</a>', 'gi');
  var map = {};
  var m;
  while ((m = re.exec(html)) !== null) {
    var sid = m[1];
    var n = parseInt(m[2], 10);
    if (!map[n]) map[n] = { lines: [], title: '' };
    if (map[n].lines.indexOf(sid) === -1) map[n].lines.push(sid);
    var label = _text(m[3]);
    if (!map[n].title && /^(第|HD|正片|OVA|SP|\d)/i.test(label)) map[n].title = label;
  }
  return Object.keys(map).map(Number).sort(function (a, b) { return a - b; }).map(function (n) {
    return {
      id: String(n),
      number: n,
      title: map[n].title,
      url: 'lmm://' + id + '/' + n + '?lines=' + map[n].lines.join(',')
    };
  });
}

function getDetail(url, opts) {
  var id = _extractId(url);
  if (!id) return Promise.reject(new Error('路漫漫: bad detail url'));
  var page = SITE + '/detail/' + id + '.html';

  return _get(page).then(function (html) {
    if (!html) throw new Error('路漫漫: detail page failed to load');

    var h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    var title = h1 ? _text(h1[1]) : ('番剧 ' + id);

    // 简介区域 = 标题到“在线观看”之间
    var start = h1 ? h1.index : 0;
    var end = html.indexOf('在线观看', start);
    var info = html.slice(start, end > start ? end : html.length);
    var plain = _text(info);

    var desc = plain.match(/剧情\s*[：:]\s*([\s\S]*?)(?:\s\d+\s*)?$/);
    var year = info.match(/\/year\/(\d{4})/);
    var remarks = plain.match(/集数\s*[：:]\s*(\S+)/);
    remarks = remarks ? remarks[1] : '';

    var genres = [];
    var gre = /<a\b[^>]*href=["'][^"']*\/vod\/show\/class\/[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi;
    var g;
    while ((g = gre.exec(info)) !== null) genres.push(_text(g[1]));

    var og = html.match(/property=["']og:image["'][^>]*content=["']([^"']+)["']/i);
    var poster = html.match(/<a\b[^>]*href=["'][^"']*\/play\/[^"']*["'][^>]*>\s*(<img\b[^>]*>)/i);
    var cover = poster ? _imgSrc(poster[1]) : (og ? _absUrl(og[1]) : null);

    return {
      id: id,
      title: title,
      englishTitle: title,
      subTitle: remarks,
      url: '/detail/' + id + '.html',
      cover: cover,
      description: desc ? desc[1].trim() : '',
      status: /完结/.test(remarks) ? 'completed' : (remarks ? 'ongoing' : 'unknown'),
      genres: genres,
      studios: [],
      type: 'anime',
      sourceId: SOURCE_ID,
      episodes: _parseEpisodes(html, id),
      year: year ? year[1] : null
    };
  });
}

function getEpisodes(url, opts) {
  return getDetail(url, opts).then(function (d) {
    return (d && d.episodes) || [];
  });
}

function _base64(s) {
  var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  var out = '', buf = 0, bits = 0;
  for (var i = 0; i < s.length; i++) {
    var v = chars.indexOf(s.charAt(i));
    if (v < 0) continue;
    buf = ((buf << 6) | v) & 0xffffff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out += String.fromCharCode((buf >> bits) & 255);
    }
  }
  return out;
}

// 苹果CMS 播放页：var player_aaaa={..., "url":"...", "encrypt":0|1|2}
function _parsePlayer(html) {
  var m = String(html || '').match(/var\s+player_\w+\s*=\s*(\{[\s\S]*?\})\s*<\/script>/i);
  if (!m) return null;
  try {
    var p = JSON.parse(m[1].replace(/;\s*$/, ''));
    var u = String(p.url || '');
    if (Number(p.encrypt) === 1) u = unescape(u);
    else if (Number(p.encrypt) === 2) u = unescape(_base64(u));
    return { url: u, from: String(p.from || '') };
  } catch (e) {
    return null;
  }
}

function getVideoSources(episodeUrl) {
  var raw = String(episodeUrl || '').trim();
  var m = raw.match(/^lmm:\/\/(\d+)\/(\d+)\?lines=([\d,]+)/);
  if (!m) return Promise.reject(new Error('路漫漫: bad episode url'));

  var tasks = m[3].split(',').map(function (sid, idx) {
    var page = SITE + '/play/' + m[1] + '_' + sid + '_' + m[2] + '.html';
    return _get(page).then(function (html) {
      var p = _parsePlayer(html);
      if (!p) return { error: '线路' + sid + ' 找不到播放器数据' };
      if (!/^https?:\/\/.+\.(m3u8|mp4)(\?|$)/i.test(p.url)) {
        return { error: '线路' + sid + ' (' + p.from + ') 不是直链' };
      }
      return {
        url: p.url,
        quality: '线路' + (idx + 1) + (p.from ? ' · ' + p.from : ''),
        container: /\.m3u8(\?|$)/i.test(p.url) ? 'hls' : 'mp4',
        headers: { 'User-Agent': UA, 'Referer': SITE + '/' }
      };
    });
  });

  return Promise.all(tasks).then(function (list) {
    var ok = list.filter(function (x) { return x.url; });
    if (!ok.length) {
      throw new Error('路漫漫: ' + list.map(function (x) { return x.error; }).join('; '));
    }
    return ok;
  });
}
