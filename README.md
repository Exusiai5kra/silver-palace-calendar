# 白银之城 · 版本活动日历

**[直接打开网页版](https://exusiai5kra.github.io/silver-palace-calendar/)** · [官方动态](https://space.bilibili.com/3546879304403742/dynamic) · [待复核消息](https://github.com/Exusiai5kra/silver-palace-calendar/issues)

非官方资料整理。按天等比例显示各阶段的卡池、活动、剧情和截止提醒。支持月份及分类多选、实时倒计时、展开全部行、全屏及按时间范围下载 PNG。日期使用 UTC+8，具体以所在服务器公告为准。页面标明最近一次资料更新时间，未公布的截止时间不做推断。

## 页面与兑换码

- [活动日历](https://exusiai5kra.github.io/silver-palace-calendar/#calendar)：电脑和手机默认使用相同的横向时间轴。手机默认按 1280px 布局视口缩放，可双指放大，无需更改浏览器设置。点击页头「切换手机版」或使用 [紧凑版链接](https://exusiai5kra.github.io/silver-palace-calendar/?view=mobile) 可恢复窄屏布局。紧凑版时间轴按周连续纵向滚动，左侧为 ISO 周数，周一开始。点日期查看当日完整日程。可切换日程列表。悬停查看日期；持续天数与横条采用相同日期跨度，单个节点不猜测持续天数。
- [截止与其他提醒](https://exusiai5kra.github.io/silver-palace-calendar/#reminders)：独立查看截止、赠礼、联动和修复。各区可分别筛选和导出。
- [兑换码](https://exusiai5kra.github.io/silver-palace-calendar/#codes)：在 `docs/codes.js` 维护来源、区服、官方生效和截止时间（UTC+8，含截止分钟）。社区记录日期不作为生效时间；可用反馈超过一周后自动转为待核实。定时任务不自动验证兑换码。

紧凑版中同一活动在一周内连接成一条色带，跨周用虚线边缘表示接续。每周默认三行，可展开本周或一次展开全部。向下翻阅时月份、星期和本周日期置顶。手机的“导出长图 → 当前视窗”覆盖可见周内的全部匹配项（含折叠的日程）。

时间轴支持鼠标左键或笔按住拖动，触摸屏直接滑动。手机桌面布局中轻点时间轴可保留悬停高亮，轻点新位置移动高亮，点日历外清除。悬停时高亮行、日期列及相交的日程；单日节点只按锚点日期匹配。页面默认缩放为 80%，可在页头调整并在当前浏览器记住。系统启用减少动态效果时禁用过渡和定位动画。

兑换码按国服、国际服分区，分别筛选。同名码可能有不同区服的截止日期，更新时按“区服 + 兑换码”确认，不把国际服反馈当作国服验证。

## 独立运行

下载仓库并解压，保留 `docs/` 目录结构，直接双击 `docs/index.html` 即可。无需安装开发工具或下载原图库。页面与图片均在本地，只有打开来源链接时才需要联网。

## 更新排期

1. 复核官方公告。在 `docs/schedule.js` 的 `sources` 表补充来源，更新 `events` 及 `updated`。增加版本时同时延长 `phases`，阶段左闭右开，日期保持连续。
2. 事件字段为 `[开始日期, 结束日期或空字符串, 行名, 筛选分类, 标题, 说明, 来源编号, 可选配图, 可选截止时刻]`。日期用 YYYY-MM-DD，时刻为 HH:mm 或 HH:mm:ss。纯节点不画持续条。有时刻无配图时填 null。按末日包含当日计算的版本需在 `inclusiveEnds` 列出相应日期。
3. 使用 Node.js 22+ 执行 `node scripts/verify.mjs`，再用浏览器确认时间轴和长图预览。提交并推送到 main 后，GitHub Pages 自动从 `/docs` 发布。
4. 回滚用 git revert 撤销对应提交后推送，勿直接覆盖其他贡献者的更改。

## 公开动态提醒

[Check official posts](https://github.com/Exusiai5kra/silver-palace-calendar/actions/workflows/check-notices.yml) 每 6 小时检查[简中官网新闻与公告](https://silverpalace.elementagames.com/zh-cn/news)（北京时间约 02:23、08:23、14:23、20:23）。支持手动 Run workflow。按发布时间检测新增公告，按批次创建 Issue，含官方链接；在 Issue 中复核并关闭，排期不会自动修改。此功能不监控旧帖编辑、所有渠道或游戏内公告。

本地只读检查：`node scripts/check-notices.mjs` 检查官网；另可使用 `node scripts/check-notices.mjs --bili` 对比 B 站官方账号与初始快照，跳过转发。B 站可能返回 412 或 -352，属可选的本地检查，不可用时请手动打开官方动态；云端只检查官网。不使用登录信息。公网接口可能限流或不可用，异常将导致工作流失败而不是报告“无更新”。可在 Actions 查看失败原因。GitHub 定时任务可能延迟，公开仓库长期无活动时可能被暂停。建议关注仓库的 Issues 和 Actions 通知。

游戏名称及相关图片归各自权利人所有。仅保留日历展示所需的少量官方小图。资料来源见每项的“来源”链接。
