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
    version: '1.0.9-diag'
  };
}

function _toUrl(u) {
  var s = String(u || '').trim();
  if (!s) return SITE + '/detail/8308.html';
  if (/^https?:\/\//i.test(s)) return s;
  if (/^\d+$/.test(s)) return SITE + '/detail/' + s + '.html';
  return SITE + '/' + s.replace(/^\/+/, '');
}

function _rawGet(url) {
  return fetch(url, {
    headers: { 'User-Agent': UA, 'Referer': SITE + '/' },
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

function getHome() {
  return Promise.resolve([{
    title: '诊断入口',
    items: [{
      id: '/detail/8308.html',
      title: '学生会也有洞！(点我进详情看诊断)',
      englishTitle: '学生会也有洞！',
      url: SITE + '/detail/8308.html',
      type: 'anime',
      sourceId: SOURCE_ID
    }]
  }]);
}

function search() { return Promise.resolve([]); }

function getDetail(url) {
  var target = _toUrl(url);
  return _rawGet(target).then(function (res) {
    var html = res.body || '';
    var matches = html.match(/\/play\/\d+_\d+_\d+\.html/g) || [];
    var episodes = [{
      id: 'diag',
      number: 0,
      title: 'status=' + res.status + ' len=' + html.length + ' playCount=' + matches.length,
      url: target
    }];
    return {
      id: target,
      title: '学生会也有洞！',
      englishTitle: '学生会也有洞！',
      url: target,
      type: 'anime',
      sourceId: SOURCE_ID,
      episodes: episodes,
      year: 2026
    };
  }).catch(function (err) {
    return {
      id: target,
      title: '学生会也有洞！',
      url: target,
      type: 'anime',
      sourceId: SOURCE_ID,
      episodes: [{
        id: 'err',
        number: 0,
        title: 'ERR: ' + (err && err.message ? err.message : String(err)),
        url: target
      }]
    };
  });
}

function getEpisodes(url) {
  return getDetail(url).then(function (d) { return d.episodes || []; });
}

function getVideoSources() { return Promise.reject(new Error('diag mode')); }
