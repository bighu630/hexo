---
title: MeshCinema：折腾一个分布式 P2P 同步观影直播项目
author: ivhu
date: 2026-12-18 16:17:55
categories:
  - 计算机
  - 项目
tags:
  - P2P
  - WebRTC
  - Cloudflare
  - Go
  - HLS
description: 基于分布式 Go 媒体节点、Cloudflare Workers/Pages 和浏览器 WebRTC DataChannel 搭建的 P2P 同步观影直播平台。
---

> 最近想和朋友在线一起看电影，又不想把所有流量都压在一台小水管服务器上，顺手折腾了一个前后端双层 P2P 的同步观影直播项目 —— **MeshCinema**。

线上体验地址：https://cinema.whosworld.fun

项目源码：https://github.com/bighu630/p2p_media

## 想做什么

核心想法很简单：

- **直播形态一起看**：大家进同一个放映厅，看同步的直播画面，配实时聊天和飘屏弹幕；晚进来的也可以点「从头开始播放」，并看到当时画面对应的历史弹幕。
- **前端托管在 Cloudflare**：网页跑在 Cloudflare Pages / Workers，不依赖本地部署，打开浏览器就能看，也能直接进管理后台播控。
- **前后端双层 P2P**：多台后端服务器之间 P2P 互连同步资源，观众浏览器之间通过 WebRTC 互相传视频分片，人越多越省源站带宽。
- **灵活的片源接入**：管理员既可以提前上传电影视频由服务端切成直播流播放，也可以直接用 OBS / FFmpeg 走 RTMP、SRT 或 HTTP HLS PUT 推流进来。

## 整体架构

```mermaid
flowchart TB
    subgraph Ingest["片源与推流"]
        Admin["管理后台<br/>上传 MP4/MKV 影片"]
        OBS["OBS / FFmpeg<br/>RTMP · SRT · HTTP PUT"]
    end

    subgraph CF["Cloudflare Edge"]
        Pages["CF Pages / Static Worker<br/>观影大厅 & 管理后台"]
        RoomDO["RoomDO (Durable Object)<br/>WebRTC 信令 · Partial Mesh 邻居<br/>分片 HAVE 索引 · SQLite 弹幕"]
        RegistryDO["RegistryDO (Durable Object)<br/>分布式后端节点注册与发现"]
    end

    subgraph Browser["浏览器 P2P Swarm"]
        VA["观众 A"] <-->|"WebRTC DataChannel<br/>.ts 分片直传"| VB["观众 B"]
        VB <-->|"WebRTC DataChannel"| VC["观众 C"]
    end

    subgraph Backend["分布式 Go 媒体后端 P2P Mesh"]
        Origin["Origin 节点<br/>一次切片 / 直播接入 / 虚拟时钟"]
        Edge1["Edge 节点 1<br/>按需预取 / 磁盘+LRU 缓存"]
        Edge2["Edge 节点 2<br/>传递式发现 / Singleflight 回源"]
        Origin <==>|"Gossip + P2P 拉片"| Edge1
        Edge1 <==>|"Gossip + P2P 拉片"| Edge2
        Origin <==>|"Gossip + P2P 拉片"| Edge2
    end

    Admin --> Origin
    OBS --> Origin
    Pages -.-> VA
    VA <-->|"WebSocket 信令 / 弹幕"| RoomDO
    VB <-->|"WebSocket 信令 / 弹幕"| RoomDO
    Origin & Edge1 & Edge2 -->|"心跳上报"| RegistryDO
    VA & VB & VC -.->|"m3u8 & P2P 未命中回源"| Edge1 & Edge2
```

没有走纯 WebRTC 实时媒体树，而是选了 **HLS 分片 + WebRTC DataChannel 互传**：看电影更看重画质（1080p/高码率）和抗抖动，3~6 秒直播延迟完全无感，分片天然适合缓存、P2P 分享、多节点回源和时移回看。

## 三个核心层

### 1. Cloudflare Edge：信令、节点发现与弹幕存储

Cloudflare Workers 不能扛大流量视频中继，但拿来做控制面非常顺手：

- **`RegistryDO`**：接收所有分布式 Go 节点的心跳，汇总健康节点列表和直播频道，前端打开就能拿到所有可用的边缘节点。
- **`RoomDO`**：按放映厅隔离。负责 WebRTC 的 Offer/Answer/ICE 信令中继、Partial Mesh 邻居推荐（每个浏览器最多直连 6 个邻居，防止大房间连接爆炸）、分片 `HAVE` 索引，以及基于 Durable Object 原生 **SQLite** 的时间轴弹幕持久化。

### 2. 前端浏览器：WebRTC P2P 分片引擎 + 从头播放

前端基于 React + `hls.js`，自己写了一层 `HlsP2PLoader` 和 `P2PEngine`：

- **P2P 优先，多节点对冲兜底**：播放器要拉某片 `.ts` 时，先查本地 192MB LRU 缓存，再走 WebRTC DataChannel（16KB 二进制分块 + SCTP 背压）向同房观众拉取；没命中或超时就轮询多个后端节点并行对冲拉回，拉完立刻广播 `HAVE` 给别人做种。
- **从头开始播放（DVR）**：点击后先从后端拉完整分片资源列表，切换 `dvr.m3u8` 从头起播，同时后台启动滑动窗口并发预取器（优先走 P2P，且前台播放急需分片时后台自动让路）。
- **时间轴弹幕**：通过 `hls.js` 的 `FRAG_CHANGED` 锚定每片对应的流时间 `mediaTimeSec`，不管你在看直播最新点还是回看开头，发出去的弹幕都打上精确画面时间戳；回看时画面按进度飘出当时弹幕，下方聊天室列表仍然按到达顺序从底部追加，不打乱讨论顺序。

### 3. 分布式 Go 后端：零依赖 P2P Mesh

后端节点用纯 Go 标准库实现（零第三方 Go 依赖，单二进制直接丢 VPS 跑），推流和切片调用 FFmpeg：

- **传递式组网**：新节点配一个 `BOOTSTRAP_PEERS` 就能握手入网，自动发现其他后端节点。
- **双层存储策略**：热分片放内存 LRU，冷分片落盘。实时直播（RTMP/SRT/HTTP）保留最近 **10 分钟** 滑动 DVR 窗口；预上传影片（VOD）保留从 `00:00` 起的整部片。
- **管理后台**：支持鉴权登录、大文件流式上传、放映厅总控（切源/停播全房同步跟随）、OBS RTMP/SRT/HTTP 一键复制推流参数、以及后端节点状态监控。

## 踩过的几个真实坑

做完 MVP 挂到线上跑起来之后，紧接着就被真实场景教育了几轮：

### 1. 循环播一个 200MB 视频，跑出 6GB 跨机流量

第一版 VOD 循环直接用了 `ffmpeg -re -stream_loop -1`，结果每循环一遍就产出全新递增编号的分片，加上 Edge 默认开启无脑预取——哪怕没人看，Edge 也在 24 小时把同一个视频一遍遍从 Origin 拖过去，30 轮下来直接干掉 6GB。

**改法**：
- **VOD 一次切片 + Go 虚拟直播时钟**：开播时 FFmpeg 全速把电影切一遍固定分片（`vod_000000.ts ~ vod_000N.ts`）就退出，CPU 直接归零；Go 用轻量时钟按真实时长循环推进 `index.m3u8`（衔接处插 `#EXT-X-DISCONTINUITY`），第 2 轮起复用同一套文件名，Edge 命中本地缓存后跨机增量流量直接变成 **0 B**。
- **按需预取（Demand-Driven Prefetch）**：Edge 节点只在 60 秒内有真实观众访问该频道时才开启预取，没人看时一字节视频也不拉。

### 2. 「从头开始播放」播到 ~40 秒卡死，网速归零

线上实测从头看一部片，前面几片飞快，到 40 秒左右直接卡死不动。扒了 `hls.js` 源码才定位到两个叠在一起的坑：
- 自定义 `HlsP2PLoader.abort()` 漏调了 `callbacks.onAbort()`，导致 `hls.js` 内部 `FragmentLoader` 的 Promise 永远不 settle，状态机永久死锁在 `FRAG_LOADING`；
- 后台预取 4 并发 + 500ms 激进对冲，在单片 ~740KB 的情况下直接打爆浏览器同域 6 连接上限，而且 `fetch` 没设超时、Edge 节点每 2 秒刷新 `dvr.m3u8` 时还在跨公网全量拉列表并加全局写锁。

补齐 `onAbort` + 硬超时、后台预取降到 2 并发并对前台加载主动让路、Edge 列表同步加 30 秒冷却后，问题彻底消失。

### 3. 切节点时播放器闪回「正在连接」全屏遮罩

原本一旦遇到节点切换或瞬时网络抖动，就直接切状态盖上全屏遮罩并重建 `hls.js`，观感很割裂。后来把「首次起播前」和「已起播后」拆开：起播后切节点与 `hls.startLoad()` 恢复全部在后台静默完成，画面保留当前帧，真缓冲不过来时只在中间出个半透明小转圈。

## 最后

目前线上挂了一台源站 + 边缘节点在跑，欢迎直接去 https://cinema.whosworld.fun 逛逛（开两个浏览器标签页进同一个放映厅，就能在下方监控面板看到 WebRTC 互相传分片的实时占比）。代码全部开源在 [bighu630/p2p_media](https://github.com/bighu630/p2p_media)，拿去自己搭小影院也很方便。
