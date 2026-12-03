# 杨林臻个人主页维护

主页、研究和教育详情页为静态 HTML，GitHub Pages 可以直接读取仓库根目录的 `index.html`、`research/<项目 ID>/index.html` 和 `education/<教育经历 ID>/index.html`。页面样式和交互共用 `assets/portfolio/`。既有 Jekyll 文章、归档和主题文件可继续使用。

## 更新内容

在 [content.json](content.json) 维护主页、研究、论文、经历与影集。带 `zh` 和 `en` 的字段分别填写中英文。

| 内容 | 修改位置 |
| --- | --- |
| 姓名、自我介绍和研究方向 | `name`、`discipline`、`intro`、`role` |
| 研究摘要和正文 | `projects[].summary`、`overview`、`approach` |
| 首页研究动图 | `projects[].conceptStages` 填写三个中英文阶段名称。与项目 ID 对应的图形和过渡在 `assets/portfolio/research-scenes.js` 中绘制。 |
| 研究焦点图 | `projects[].cover`。用于研究页顶部和首页卡片的静态备用图。可设置 `thumb` 使用独立缩略图、`full` 使用灯箱原图，或设置 `fit: "contain"` 完整显示焦点图。 |
| 一分钟科普 | `projects[].explainer`。填 `src`、`mime`、`poster`、`seconds`、双语 `title` 和 VTT 字幕。播放器在对应研究详情页顶部显示。 |
| 项目图组和视频 | `projects[].media`。图片用 `type: "image"`，视频用 `type: "video"`。按展示顺序排列。 |
| 交互式技术路线 | `projects[].workflow`。每步填写 `title` 和 `detail`。 |
| 研究拓展段落 | `projects[].sections`。每项含 `title` 与 `paragraphs`，段落可包含中英文。 |
| 教育经历、论文 | `education[].emblem` 指向本地校徽。期刊论文关联研究填写 `publications[].project`，标题会链接到详情页。预印本使用 `kind: "preprint"`。 |
| 课程与成绩 | `education[].courses` 含 `name` 和可选 `grade`，`education[].grades` 含 `name` 与 `value`。成绩按原始数值记录，待确认评分制与课程清单后再补充。 |
| 获奖与学术经历 | 在对应教育阶段的 `awards` 填 `name` 和可选的 `date`、`description`、`link`。`activities` 含 `title`、`description`，并可链接研究项目。 |
| 会议报告 | `conferences`。`format` 用 `oral` 或 `poster`，可填写会议链接 `eventUrl` 与关联研究 `project`。 |
| 摄影作品与生活照片 | `photoProfiles` 为外部作品集入口。`gallery` 添加可公开的作品原图，填写 `alt`、`caption`、`credit`、`creditUrl`，后两项可将署名链接到原作品页。 |
| 学术邮箱、Google Scholar、ORCID、PDF 简历 | `links`。填入后显示对应入口。 |
| 个人照 | `portrait` 填 `src`、`width`、`height` 与双语 `alt`，可加 `small` 和 `smallWidth` 作为较小屏幕的图片来源。 |

将媒体放在 `assets/portfolio/media/`，在数据文件内使用从仓库根目录起的路径。可使用 HTTPS 媒体文件链接。确认可公开的素材再添加到公开仓库。

项目图片示例

```json
{
  "type": "image",
  "src": "assets/portfolio/media/healthcare-overview.webp",
  "alt": { "zh": "深圳就医出行网络图", "en": "Healthcare mobility network in Shenzhen" },
  "caption": { "zh": "研究区与就医网络", "en": "Study area and healthcare mobility network" }
}
```

视频示例

```json
{
  "type": "video",
  "src": "assets/portfolio/media/demo.mp4",
  "poster": "assets/portfolio/media/demo-cover.webp",
  "title": { "zh": "情景回放演示", "en": "Scenario playback demonstration" },
  "captions": [
    { "src": "assets/portfolio/media/demo-zh.vtt", "language": "zh", "title": "中文" }
  ]
}
```

生活照片可沿用图片示例的 `src`、`alt`、`caption`，活动现场和旅行照片可添加简短图注与摄影署名。

## 生成与预览

在仓库根目录运行以下命令，无需安装前端依赖。

```sh
node portfolio/build.mjs
node portfolio/build.mjs --check
python3 -m http.server 8080
```

在本机打开 <http://localhost:8080/>。提交编辑后的数据、生成的 HTML 和新增资源。新增项目时添加唯一的短横线 ID，生成器会建立子页。删除项目时一同删除对应的 `research/<项目 ID>/index.html`。

## 影像署名

珠三角相关封面采用 NASA Earth Observatory 的 [2014 年 11 月 16 日珠江三角洲 Landsat 8 影像](https://science.nasa.gov/earth/earth-observatory/the-worlds-largest-urban-area-86603/)，制图 Joshua Stevens，数据来自 USGS。项目封面如使用概念图，图注会标明用途。

论文图件的来源和许可见对应项目页面的图注与链接。

首页照片向下滚动时散为细像素并淡出，导航平滑移入屏幕底部，保留 LY 标识与置顶入口。研究、论文、简历与摄影卡片采用半透明底色，悬停或聚焦时高亮边框。

教育经历使用学校公布的校徽 [华南理工大学](https://www.scut.edu.cn/new/9017/list.htm)、[哈尔滨工业大学（深圳）](https://www.hitsz.edu.cn/30/list.htm)与[暨南大学](https://120th.jnu.edu.cn/2026/0402/c43915a852962/page.htm)。哈工大图样来自[校方视觉识别手册](https://zri.hit.edu.cn/_upload/article/files/98/51/0533957a4593ace7556731065e61/375a362f-fbc3-4fc2-ba9e-2a62ab40d890.pdf#page=4)。

首页背景使用 WGS84 地理数据。海岸、河湖、建成区、路网和铁路从 [Natural Earth 1:10m 矢量数据](https://github.com/nvkelso/natural-earth-vector/tree/ca96624a56bd078437bca8184e78163e5039ad19)裁切，路网版本为 5.0.0。山体纹理使用 [Natural Earth I 1:50m 彩色晕渲](https://www.naturalearthdata.com/downloads/50m-raster-data/50m-natural-earth-1/)，裁切后重新配色。地图采用适合区域浏览的比例尺。

九市与两个特别行政区轮廓由 [mapchina 0.1.0](https://github.com/xmc811/mapchina/tree/053136c) 的区县边界归并。广深市界保留较细的轮廓，与[广州](https://www.gz.gov.cn/attachment/7/7950/7950670/10612862.pdf#page=4)及[深圳](https://mzj.sz.gov.cn/szmz/pc/bmxx/mzfwzy/xzqh/bmxx/content/post_2925240.html)的区划范围核对。本站提供归并后的[地图边界数据](../assets/portfolio/bay-area-boundaries.js)，采用 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)，署名 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)。

导航中的「学术概念」可回放常态流动、降雨增强、暴雨扰动和雨后恢复。拖动情景进度条可暂停并对比不同时间点。多轮雨带按各自的时间和路径移动。示例积水区具有不同的汇水与退水速率，网格、站点和线路依据其位置的雨情与积水变化。橙红色表示配送缺口，青绿色表示该网格的缺口近期缩小。

示例服务区沿广州、东莞和深圳的城市走廊延展，边缘权重随离开样本核心范围和接近常态配送极限逐步减小。样本归属于所在城市的陆地范围。总览将相邻颜色合成为边缘渐淡的斑块，放大后显示由样本点附近生成的不规则 Voronoi 单元。

点击全景地图上的广州或深圳，可打开中心城区放大框。拖动地图可平移，滚轮与正负按钮可缩放。各市的末端送达率、改派需求、未送达需求与相对就医流量随情景时间更新。配送指标按本市示例网格的常态需求计算，就医流量以本市常态为 100%。

局部街道来自 OpenStreetMap。广州使用 [guangzhou-3d 路网快照](https://github.com/Tsdsj/guangzhou-3d/tree/8e985efd338e85692b78c28c163c77e3daf08342)，深圳使用 [route-plan 收录的 Geofabrik 提取数据](https://github.com/konrad9523/route-plan/tree/e7625412ba6bfd02d5facc2d947e64e828bcf34d)。地铁线形、站点与名称来自 [Metro-Map 的 OpenStreetMap 数据](https://github.com/oer-afk/Metro-Map/tree/a6a931ecfddecd0ccc734dd714a2ecd032765be0)。[广州](../assets/portfolio/cities/guangzhou.json)与[深圳](../assets/portfolio/cities/shenzhen.json)局部数据经过裁切、简化与坐标编码。两份数据均采用 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)，署名 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)。

局部地图上的地铁区间和道路在示例区段达到各自的情景阈值时中断，随着积水减轻可重新通行。雨带、积水和服务变化均为学术情景演示。研究区「动效设置」可暂停全站循环动画。开启系统「减少动态效果」时，可在进度条上手动比较不同时间点。

摄影区的广州塔、中山孙文西路、韶关北江桥三图来自本人小红书主页的公开预览，可在 `gallery` 中用原图替换。
