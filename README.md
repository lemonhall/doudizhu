# 3D 斗地主 (HTML5 + Three.js)

这是一个基于 HTML5 和 Three.js 的 3D 斗地主游戏原型。

## 功能特性

- **3D 场景**：使用 Three.js 构建的 3D 桌面环境。
- **动态牌面**：使用 Canvas API 动态生成扑克牌纹理，无需外部图片资源。
- **交互体验**：
  - 点击“发牌”按钮进行发牌动画。
  - 点击手牌可以选中（弹起）或取消选中。
- **光影效果**：包含环境光和投射阴影的平行光。

## 如何运行

由于使用了 ES6 模块或为了获得最佳体验，建议使用本地服务器运行。

### 方法 1: 使用 VS Code Live Server 插件 (推荐)
1. 在 VS Code 中安装 "Live Server" 插件。
2. 右键点击 `index.html` 文件。
3. 选择 "Open with Live Server"。

### 方法 2: 直接打开
直接双击 `index.html` 文件在浏览器中打开。
*注意：某些浏览器可能会因为安全策略限制本地文件的纹理加载（虽然本项目使用的是 Canvas 纹理，通常没问题，但建议使用服务器方式）。*

## 文件结构

- `index.html`: 游戏入口文件。
- `css/style.css`: 样式文件。
- `js/game.js`: 游戏核心逻辑（Three.js 场景、交互等）。

---

> **License notice (2026-12-20):** this repository is licensed under the **MIT + NO CLAUDE License (MITNC-1.0)** — see [LICENSE](LICENSE). It supersedes earlier license statements in this README. Third-party components keep their original licenses. Upstream license: https://github.com/the-shop/mitnc
