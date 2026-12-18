# 博客 Markdown 排版与绘图规范

本仓库已通过 `scripts/markdown.js`、`source/css/markdown.css` 和 `source/js/markdown-diagrams.js` 为 Volantis 主题做了统一增强，写作时按以下约定即可获得一致的亮/暗双模式视觉效果。

## 1. 标题与正文
- 正文从二级标题 `##` 开始，**不要在正文使用 `# 一级标题`**（一级标题留给 Front-matter 的 `title`）。
- 重点概念使用 **加粗**，命令、字段名、路径、函数名使用行内代码 `` `code` ``。
- 独立图片前后保留空行，让图片自动进入居中卡片与图注布局。

## 2. 提示框（Callout）
支持 GitHub 风格的五种提示框（自动配图标与亮/暗配色）：

```markdown
> [!NOTE]
> 补充背景说明。

> [!TIP]
> 最佳实践或效率技巧。

> [!IMPORTANT]
> 不可忽略的关键前提。

> [!WARNING]
> 需要注意的副作用或风险。

> [!CAUTION]
> 不可逆或高危操作警示。
```

## 3. 图片与多图排版
- **单图（自动卡片边框 + 点击放大灯箱 + 智能图注）**：
  ```markdown
  ![图注文字会居中显示在图下方](https://example.com/demo.png)
  ```
  > 注：如果 `alt` 是 Typora 默认生成的 `image-2026...`、`img`、`Imgur` 等无意义占位名，构建时会自动隐藏图注，只保留干净画框。
- **连续多图并排（桌面端自动 2~3 列，移动端自动单列）**：
  直接在同一段落连续放两到三张图，或用 `.markdown-gallery` 容器：
  ```html
  <div class="markdown-gallery" data-cols="2">
    <img src="https://example.com/1.png" alt="改造前" />
    <img src="https://example.com/2.png" alt="改造后" />
  </div>
  ```

## 4. 绘图选型建议

### A. 流程图 / 时序图 / 状态图 / 分层架构 -> 直接用 Mermaid
站点已随构建打包本地 `mermaid` 资源，自动按亮/暗模式切换定制配色，并自带顶部「放大 / 源码」工具栏。推荐用 `accTitle:` 给图表加标题：

````markdown
```mermaid
flowchart TD
    accTitle: 请求处理流程
    A["客户端"] --> B["网关鉴权"]
    B --> C["业务服务"]
```
````

### B. 复杂原理图 / 架构图 / 曲线图 -> 本地 SVG 存放 `source/img/diagrams/`
适合 Excalidraw 导出 SVG 或手绘矢量图，放进 `source/img/diagrams/xxx.svg`，在 Markdown 里直接引用：

```markdown
![以太坊 MPT 状态更新与历史回滚结构](/img/diagrams/mpt-state-update.svg)
```

优势：不依赖第三方图床、缩放永不模糊、随博客仓库一起版本管理，点击同样支持灯箱查看。
