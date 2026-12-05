---
title: redme book power-profiles-daemon不可用解决方案
author: ivhu
date: 2026-12-05 16:09:22
categories:
- linux
tags:
- redmebook
- ppd
description:
---

# redme book power-profiles-daemon 失效问题修复

## 现象

powerprofilesctl 可以切换电池模式，但是无论切换到什么模式，再看还是balance

## 修复方法

用redhat的ppd,而不是官方的power-profiles-daemon

```sh
sudo pacman -S tuned tuned-ppd  
```

装好之后就和正常使用ppd一样

```sh
sudo systemctl enable --now power-profiles-daemon # 或者restart
```

目前看我的笔记本是可用了



## 杂

我印象里面一年前我这个redmebook用ppd还是正常的，没出现过什么问题，好像就是今年开始有时候ppd能调节电池，有时候不能（表现为调到其他档位都会立刻回归到balance）

找ai找到了大致原因是红米的电池管理和linux的电池管理有点冲突，power-profiles解决不了这个冲突，就一直会退到balacne
