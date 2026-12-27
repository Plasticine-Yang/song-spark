# 08: 实现本地进度/收藏持久化、跨曲收藏夹与 Markdown / Anki 导出

**Spec:** [spec.md](../../song-spark-mvp/spec.md)（第 3.1、7 节）

**What to build:** 学习者刷新页面或下次再访问时，各首歌的乐段通关徽标、已收藏的**可迁移表达**与**乐句**、默认**注音档位**、耳机模式及设备录音偏移偏好都会自动恢复（自查录音音频不落盘）；曲库首页卡片实时展示每首歌的通关进度，且可在「单曲收获卡」与全局「我的收藏」抽屉中一键导出 Markdown 学习笔记（`.md`）与 Anki 制表符卡片（`.tsv`）。

**Blocked by:** 05: 实现 Step 2 单句精学拆解轮播、可迁移表达与口语参考音播放, 07: 实现 Step 4 提词器跟唱、本地自查录音对比与无分数毕业验收

**Status:** done

- [x] 实现带版本标识的 `localStorage`（Key `song-spark:v1`，`storageVersion: 1`）持久化读写与损坏数据安全回退，保存进度/徽标、偏好设置与收藏项，绝不将自查录音音频写入存储
- [x] 将持久化后的乐段通关计数与徽标实时回显至精选曲库首页卡片及左侧章节导航栏；全核心乐段通关时解锁完整「单曲收获卡」展示
- [x] 实现全局「我的收藏」抽屉（按歌曲分组展示已收藏的**可迁移表达**与**乐句**，支持取消收藏）
- [x] 实现纯前端零依赖导出：Markdown 学习笔记（`.md`，按曲目分节含读音/释义/例句）与 Anki 制表符文本（`.tsv`，UTF-8 `Front\tBack` 安全转义制表符与换行）
- [x] 单元测试覆盖 `localStorage` 序列化/版本校验/损坏兜底，以及 Markdown 与 Anki TSV 导出格式和特殊字符转义

## Comments

- Merged into `feat/song-spark-mvp` at `ac65829fd6141cff1f9da19f0ba5e9ddf5b4aa2a` (impl commit `8a128fa`).
- Post-review fixes merged at `1e7b4aa39a9c203db92de2fa61d67d04b6d2b41d` (commit `52a0ae4`): `CatalogPage` avoids showing misleading `0/4` vs `1/3` denominator before pack loads; `CollectionDrawer` uses `跨歌曲汇总` wording; `useAppStore` removes non-deduplicated duplicate `countCompletedSegments`.
- Verified with `pnpm test` (19/19 files, 119/119 tests) and `pnpm build`.
