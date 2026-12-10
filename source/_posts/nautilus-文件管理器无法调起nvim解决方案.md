---
title: nautilus 文件管理器无法调起nvim解决方案
author: ivhu
date: 2026-12-10 21:25:44
categories:
  - linux
tags:
 - nautilus
description:
---

大概率就是因为没有安装 gnome-terminal 或 xterm 导致的。

在 Linux（尤其是 Arch Linux 配合 Hyprland、Niri 等非 GNOME 完整桌面环境）中，Nautilus 依赖底层库 gio / glib 来启动需要终端的应用。

原因分析

• 硬编码的终端列表：Neovim 的桌面文件（nvim.desktop）包含 Terminal=true，说明它必须在终端模拟器中运行。而 GLib 在寻找终端时，默认按固定顺序查找 gnome-terminal、nxterm、color-xterm、rxvt、xterm 等传统终端。
• 现代终端未被自动识别：如果你使用的是 Kitty（或 Alacritty、Foot、WezTerm 等），由于它们不在 GLib 的默认查找列表里，Nautilus 点击打开时就会直接静默失败，没有任何反应。

解决方法（无需安装 GNOME Terminal）

既然你已经在使用 Kitty，不需要为了它专门装一套臃肿的 gnome-terminal，可以通过以下两种方式解决：

方法：覆盖 nvim.desktop 启动命令（最推荐、最稳定）

把系统的 nvim.desktop 复制到用户目录，直接指定用 Kitty 启动 nvim，并将 Terminal 改为 false：

```
cp /usr/share/applications/nvim.desktop ~/.local/share/applications/
sed -i 's|^Exec=nvim %F|Exec=kitty -e nvim %F|' ~/.local/share/applications/nvim.desktop
sed -i 's|^Terminal=true|Terminal=false|' ~/.local/share/applications/nvim.desktop
update-desktop-database ~/.local/share/applications/

```
