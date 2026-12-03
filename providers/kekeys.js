const DEFAULT_BASE_URL = "https://www.kkys01.com";

const DEFAULT_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Referer: DEFAULT_BASE_URL + "/",
};

function resolveUrl(baseUrl, path) {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${cleanBase}${cleanPath}`;
}

function decodeHtmlEntities(str = "") {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ");
}

function stripTags(html = "") {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchHtml(url, headers = DEFAULT_HEADERS) {
  const res = await fetch(url, {
    headers: { ...DEFAULT_HEADERS, ...headers },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} when fetching ${url}`);
  }
  return await res.text();
}

/**
 * 解析卡片列表（首页 / 频道 / 推荐）
 */
function parseVodCards(html, baseUrl = DEFAULT_BASE_URL) {
  const items = [];
  const cardRegex =
    /<div\s+class="module-item"[\s\S]*?<a\s+href="(\/detail\/\d+\.html)"[\s\S]*?<\/a>\s*<\/div>/gi;

  let match;
  while ((match = cardRegex.exec(html)) !== null) {
    const block = match[0];
    const detailPath = match[1];
    const idMatch = detailPath.match(/\/detail\/(\d+)\.html/);

    // 跳过占位图，优先取封面图 data-original
    const coverMatches = [
      ...block.matchAll(/data-original="([^"]+)"/gi),
    ].map((m) => m[1]);
    const cover =
      coverMatches.find((u) => !u.includes("logo_placeholder")) ||
      coverMatches[0] ||
      "";

    // 跳过干扰项“可可影视-kekys.com”，取真实标题
    const titleMatches = [
      ...block.matchAll(/<div\s+class="v-item-title"[^>]*>([\s\S]*?)<\/div>/gi),
    ]
      .map((m) => stripTags(m[1]))
      .filter((t) => t && !/kekys\.com/i.test(t));

    const statusMatch = block.match(
      /<div\s+class="v-item-bottom"[\s\S]*?<span>([\s\S]*?)<\/span>/i
    );

    items.push({
      id: idMatch ? idMatch[1] : detailPath,
      title: titleMatches[0] || "",
      cover: resolveUrl(baseUrl, cover),
      remarks: statusMatch ? stripTags(statusMatch[1]) : "",
      url: resolveUrl(baseUrl, detailPath),
    });
  }

  return items;
}

/**
 * 获取首页/频道列表（channelId: 1电影, 2连续剧, 3动漫, 4综艺纪录, 6短剧）
 */
export async function getHome(channelId = 3, baseUrl = DEFAULT_BASE_URL) {
  const url = channelId
    ? resolveUrl(baseUrl, `/channel/${channelId}.html`)
    : resolveUrl(baseUrl, "/");
  const html = await fetchHtml(url);
  return parseVodCards(html, baseUrl);
}

/**
 * 搜索影片
 */
export async function search(keyword, baseUrl = DEFAULT_BASE_URL) {
  const searchUrl = `${resolveUrl(baseUrl, "/search")}?k=${encodeURIComponent(
    keyword
  )}`;
  const html = await fetchHtml(searchUrl);
  return parseVodCards(html, baseUrl);
}

/**
 * 获取详情页信息（线路 + 选集）
 */
export async function getDetail(idOrUrl, baseUrl = DEFAULT_BASE_URL) {
  const detailUrl = /^https?:\/\//i.test(idOrUrl)
    ? idOrUrl
    : resolveUrl(baseUrl, `/detail/${idOrUrl}.html`);
  const html = await fetchHtml(detailUrl);

  // 第 2 个 strong 为真实标题
  const titleMatches = [
    ...html.matchAll(
      /<div\s+class="detail-title"[\s\S]*?>([\s\S]*?)<\/div>/i
    ),
  ];
  let title = "";
  if (titleMatches[0]) {
    const strongs = [
      ...titleMatches[0][1].matchAll(/<strong[^>]*>([\s\S]*?)<\/strong>/gi),
    ].map((m) => stripTags(m[1]));
    title = strongs[1] || strongs[0] || "";
  }

  const coverMatch = html.match(
    /<div\s+class="detail-pic"[\s\S]*?data-original="([^"]+)"/i
  );
  const descMatch = html.match(
    /<div\s+class="detail-desc"[\s\S]*?<p>([\s\S]*?)<\/p>/i
  );

  // 解析线路名称
  const sourceBlockMatch = html.match(
    /<div\s+class="source-list-box-main">([\s\S]*?)<\/div>\s*<\/div>\s*<div\s+class="episode-list-box/i
  );
  const sources = [];
  if (sourceBlockMatch) {
    const srcMatches = [
      ...sourceBlockMatch[1].matchAll(
        /<a[^>]*class="[^"]*source-item[^"]*"[^>]*>([\s\S]*?)<\/a>/gi
      ),
    ];
    for (const m of srcMatches) {
      const labelMatch = m[1].match(
        /<span\s+class="source-item-label"[^>]*>([\s\S]*?)<\/span>/i
      );
      sources.push(labelMatch ? stripTags(labelMatch[1]) : stripTags(m[1]));
    }
  }

  // 解析各线路对应的选集列表
  const epListBlockMatch = html.match(
    /<div\s+class="episode-list-box-main">([\s\S]*?)<\/div>\s*<\/div>\s*<script>/i
  );
  const playlist = [];
  if (epListBlockMatch) {
    const listMatches = [
      ...epListBlockMatch[1].matchAll(
        /<div\s+class="episode-list"[^>]*>([\s\S]*?)<\/div>/gi
      ),
    ];
    listMatches.forEach((listMatch, idx) => {
      const episodes = [];
      const epMatches = [
        ...listMatch[1].matchAll(
          /<a\s+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi
        ),
      ];
      for (const ep of epMatches) {
        episodes.push({
          name: stripTags(ep[2]) || "正片",
          url: resolveUrl(baseUrl, ep[1]),
        });
      }
      playlist.push({
        sourceName: sources[idx] || `线路${idx + 1}`,
        episodes,
      });
    });
  }

  const vodIdMatch = detailUrl.match(/\/detail\/(\d+)\.html/);

  return {
    id: vodIdMatch ? vodIdMatch[1] : String(idOrUrl),
    title,
    cover: coverMatch ? resolveUrl(baseUrl, coverMatch[1]) : "",
    description: descMatch ? stripTags(descMatch[1]) : "",
    url: detailUrl,
    playlist,
  };
}

/**
 * 解析播放页，提取真实视频地址（.m3u8 / .mp4）
 */
export async function getPlayUrl(playUrlOrPath, baseUrl = DEFAULT_BASE_URL) {
  const playUrl = /^https?:\/\//i.test(playUrlOrPath)
    ? playUrlOrPath
    : resolveUrl(baseUrl, playUrlOrPath);
  const html = await fetchHtml(playUrl);

  // 匹配 playSource.src
  const srcMatch =
    html.match(/playSource\s*=\s*\{[\s\S]*?src\s*:\s*["']([^"']+)["']/i) ||
    html.match(/(https?:\/\/[^\s"'<>]+\.m3u8[^\s"'<>]*)/i) ||
    html.match(/(https?:\/\/[^\s"'<>]+\.mp4[^\s"'<>]*)/i);

  if (!srcMatch) {
    throw new Error(`未在播放页找到视频地址: ${playUrl}`);
  }

  const streamUrl = decodeHtmlEntities(srcMatch[1]);
  const isM3u8 = /\.m3u8(\?|$)/i.test(streamUrl);

  return {
    url: streamUrl,
    type: isM3u8 ? "hls" : "mp4",
    headers: {
      "User-Agent": DEFAULT_HEADERS["User-Agent"],
      Referer: `${baseUrl}/`,
    },
  };
}

export default {
  id: "kekeys",
  name: "可可影视",
  getHome,
  search,
  getDetail,
  getPlayUrl,
};
