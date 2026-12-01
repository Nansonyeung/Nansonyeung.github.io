# 杨林臻个人主页维护

主页、研究和教育详情页为静态 HTML，GitHub Pages 可以直接读取仓库根目录的 `index.html`、`research/<项目 ID>/index.html` 和 `education/<教育经历 ID>/index.html`。页面样式和交互共用 `assets/portfolio/`。既有 Jekyll 文章、归档和主题文件可继续使用。

## 更新内容

在 [content.json](content.json) 维护主页、研究、论文、经历与影集。带 `zh` 和 `en` 的字段分别填写中英文。

| 内容 | 修改位置 |
| --- | --- |
| 自我介绍或研究方向 | `role`、`headline`、`intro` |
| 研究摘要和正文 | `projects[].summary`、`overview`、`approach` |
| 研究焦点图 | `projects[].cover`。用于首页卡片和研究页顶部。可设置 `thumb` 使用独立缩略图、`full` 使用灯箱原图，或设置 `fit: "contain"` 完整显示焦点图。 |
| 项目图组和视频 | `projects[].media`。图片用 `type: "image"`，视频用 `type: "video"`。按展示顺序排列。 |
| 交互式技术路线 | `projects[].workflow`。每步填写 `title` 和 `detail`。 |
| 研究拓展段落 | `projects[].sections`。每项含 `title` 与 `paragraphs`，段落可包含中英文。 |
| 教育经历、论文 | `education`、`publications` |
| 课程与成绩 | `education[].courses` 含 `name` 和可选 `grade`，`education[].grades` 含 `name` 与 `value`。 |
| 获奖与学术经历 | `education[].awards` 含 `name`、可选 `date` 和 `description`。 `education[].activities` 含 `title`、`description`，并可链接研究项目。 |
| 生活照片 | `gallery`。每项为图片记录，可选 `caption`、`credit`、`creditUrl`。 |
| 学术邮箱、Google Scholar、ORCID、PDF 简历 | `links`。填入后显示对应入口。 |
| 个人照 | `portrait`，记录格式同图片。 |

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

首页和珠三角相关封面采用 NASA Earth Observatory 的 [2014 年 11 月 16 日珠江三角洲 Landsat 8 影像](https://science.nasa.gov/earth/earth-observatory/the-worlds-largest-urban-area-86603/)，制图 Joshua Stevens，数据来自 USGS。项目封面如使用概念图，图注会标明用途。

论文图件的来源和许可见对应项目页面的图注与链接。
