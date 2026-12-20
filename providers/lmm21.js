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
    version: '1.0.8-diag'
  };
}

function _toUrl(u) {
  var s = String(u || '').trim();
  if (!s) return SITE + '/';
  if (/^https?:\/\//i.test(s)) return s;
  if (/^\d+$/.test(s)) return SITE + '/detail/' + s + '.html';
  if (s.indexOf('/detail/') === 0 || s.indexOf('detail/') === 0) {
    return SITE + '/' + s.replace(/^\/+/, '');
  }
  return SITE + '/' + s.replace(/^\/+/, '');
}

function _rawGet(url) {
  return fetch(url, {
    headers: {
      'User-Agent': UA,
      'Referer': SITE + '/'
    },
    timeoutMs: 10000
  }).then(function (r) {
    if (typeof r === 'string') return { status: 200, body: r };
    var body = '';
    if (r && typeof r.body === 'string') body = r.body;
    else if (r && typeof r.text === 'string') body = r.text;
    else if (r && r.body != null) body = String(r.body);
    return { status: (r && r.status) || 0, body: body };
  });
}

function getDetail(url) {
  var target = _toUrl(url);
  return _rawGet(target).then(function (res) {
    var html = res.body || '';
    var matches = html.match(/\/play\/\d+_\d+_\d+\.html/g) || [];
    var episodes = [];
    var seen = {};
    var n = 1;
    for (var i = 0; i < matches.length; i++) {
      var href = SITE + matches[i];
      if (seen[href]) continue;
      seen[href] = 1;
      episodes.push({
        id: String(n),
        number: n,
        title: '第' + n + '集',
        url: href
      });
      n++;
    }

    if (!episodes.length) {
      episodes.push({
        id: 'diag',
        number: 0,
        title: '[DIAG] status=' + res.status + ' len=' + html.length + ' url=' + target,
        url: target
      });
    }

    var h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    var title = h1 ? h1[1].replace(/<[^>]*>/g, '').trim() : 'LMM21';

    return {
      id: target,
      title: title || 'LMM21',
      englishTitle: title || 'LMM21',
      url: target,
      cover: null,
      description: 'len=' + html.length,
      status: 'unknown',
      genres: [],
      studios: [],
      type: 'anime',
      sourceId: SOURCE_ID,
      episodes: episodes,
      year: null
    };
  }).catch(function (err) {
    return {
      id: target,
      title: 'LMM21',
      url: target,
      type: 'anime',
      sourceId: SOURCE_ID,
      episodes: [{
        id: 'err',
        number: 0,
        title: '[ERR] ' + (err && err.message ? err.message : String(err)),
        url: target
      }]
    };
  });
}

function getEpisodes(url) {
  return getDetail(url).then(function (d) { return d.episodes || []; });
}

function getHome() { return Promise.resolve([]); }
function search() { return Promise.resolve([]); }
function getVideoSources() { return Promise.reject(new Error('diag mode')); }
