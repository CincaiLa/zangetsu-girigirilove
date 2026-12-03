var SOURCE_ID = (typeof __SOURCE_ID !== 'undefined' && __SOURCE_ID)
  ? String(__SOURCE_ID) : 'kekeys';

var SITE = 'https://www.kkys01.com';
var UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
  + '(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function getInfo() {
  return {
    name: '可可影视',
    lang: 'zh',
    baseUrl: SITE,
    logo: 'https://vf.jzxjlj.com/vod_pc_static_kkdy/images/favicon.ico?ver=2342423',
    type: 'anime',
    version: '1.0.0'
  };
}

function getHome(opts) {
  return fetch(SITE + '/channel/3.html', {
    headers: { 'User-Agent': UA, 'Referer': SITE + '/' },
    timeoutMs: 10000
  }).then(function (r) {
    var html = typeof r === 'string' ? r : (r && r.body ? String(r.body) : '');
    return html ? [{ title: '测试连通', items: [] }] : [];
  }).catch(function () {
    return [];
  });
}

function search(query, page, opts) {
  return Promise.resolve([]);
}

function getDetail(url, opts) {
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

function getEpisodes(url, opts) {
  return Promise.resolve([]);
}

function getVideoSources(episodeUrl) {
  return Promise.resolve([]);
}
