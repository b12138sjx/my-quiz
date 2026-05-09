# quiz-h5 · 趣味测评馆

一个基于 Vue 3 + Vite + Pinia 的 H5 测评应用，已内置：

- 💞 **测测你和他/她应该如何发展**：20 题 MBTI 式情感关系测评，4 个维度 → 16 种结果
- 💼 **能测一下我适合干什么职业吗？**：25 题 MBTI 式职业方向测评，5 个维度 → 32 种结果
- 🔮 **你的隐藏人格是什么？**：MBTI 风格性格测评

整体设计成「**多题库可扩展**」的结构，新增一套测评只需要写一份 JSON。

## 启动

```bash
pnpm install
pnpm dev
```

## 目录结构

```
src/
├─ engine/
│  └─ scorer.ts          通用打分引擎（与具体题库无关）
├─ quizzes/              所有题库都放在这里
│  ├─ index.ts           题库注册表
│  ├─ relationship.json  关系发展测评
│  ├─ career.json        职业方向测评
│  └─ personality.json   人格测评
├─ stores/quiz.ts        Pinia 状态：当前题库、答案、结果
└─ pages/
   ├─ Lobby.vue          题库大厅（首页）
   ├─ Start.vue          某个题库的开始页
   ├─ Question.vue       答题页
   └─ Result.vue         结果页
```

路由形如 `/q/:id`、`/q/:id/question`、`/q/:id/result`，每套题库都有自己独立的 URL，可以单独分享。

## 如何新增一套题库

1. 在 `src/quizzes/` 下新建一个 `xxx.json`（例如 `friendship.json`）。
2. 按下面的字段填写题库内容：

   ```jsonc
   {
     "id": "friendship",                              // 唯一 id，会出现在 URL 中
     "title": "你和朋友的相处模式",
     "subtitle": "10 题快速测一测",
     "cover": "🤝",
     "bgGradient": "linear-gradient(135deg, #...)",   // 题库主题色

     "dimensions": [["X", "Y"], ["A", "B"]],          // 任意对数；每对取分高的一边
     "tieBreaker": "second",                          // 平分策略：'first' / 'second'，
                                                      // 也可以传数组，对每对维度独立指定保守标签：["Y","B"]
     "resultIdSeparator": "-",                        // 结果 id 拼接符，"" 即可省略
     "dimensionsMeta": {                              // 可选；用于结果页深度解读
       "X": { "name": "...", "desc": "...", "strength": "...", "risk": "...", "tip": "..." },
       "Y": { "name": "...", "desc": "...", "strength": "...", "risk": "...", "tip": "..." }
     },

     "questions": [
       {
         "id": 1,
         "text": "题干？",
         "options": [
           { "text": "选项 A", "scores": ["X", "A"] },         // 简写：每个标签 +1
           { "text": "选项 B", "scores": { "Y": 2, "B": 1 } }  // 也支持对象写法
         ]
       }
     ],

     "results": [
       {
         "id": "X-A",
         "title": "...",
         "subtitle": "...",
         "description": "...",
         "tags": ["...", "..."],
         "color": "#FF6B9D",
         "advice": "...",                   // 可选，"行动建议" 区块
         "oneLiner": "...",                 // 可选，"你可以这样说" 区块
         "fitJobs": ["...", "..."],         // 可选，"适合你的职业方向" 标签
         "unfitJobs": ["...", "..."]        // 可选，"不太适合你的工作"
       }
     ]
   }
   ```

3. 在 `src/quizzes/index.ts` 中 import 并加进 `QUIZZES` 数组：

   ```ts
   import friendship from './friendship.json'
   const QUIZZES: Quiz[] = [relationship, career, personality, friendship as unknown as Quiz]
   ```

4. 完成。题库会自动出现在大厅页，无需修改任何页面代码。

## 评分逻辑（scorer.ts）

- 每个选项的 `scores` 可以是：
  - 数组：`["A", "H"]`（每个标签得 1 分）
  - 对象：`{ "A": 2, "H": 1 }`（自定义权重）
- 用户答完所有题后，对所有标签做累加。
- 在每对 `dimensions` 中取得分较高的一边，依次拼接成结果 `id`，再去 `results` 里查。
- 找不到精确匹配时，用最小汉明距离做模糊匹配，保证一定能给出结果。
- 平分时按 `tieBreaker` 决定取哪一边，默认 `second`。

## 关系发展测评类型代码

四位代码组合：

| 维度       | 标签 | 含义                       |
| ---------- | ---- | -------------------------- |
| 发展节奏   | A    | 主动推进                   |
|            | O    | 观察等待                   |
| 情感浓度   | H    | 高浓度投入                 |
|            | C    | 轻松相处                   |
| 关系边界   | B    | 深度绑定                   |
|            | I    | 独立边界                   |
| 现实落地   | R    | 现实规划                   |
|            | F    | 感觉探索                   |

例如 `A-H-B-R = 强烈奔赴型`，`O-C-I-F = 顺其自然型`，共 16 种类型。
