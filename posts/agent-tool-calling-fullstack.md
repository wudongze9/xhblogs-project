---
title: "给 Agent 接上前后端：一次工具调用链路的完整实现"
date: "2026-08-07 18:20:00"
description: "用 Next.js、TypeScript 和 SQLite 实现一个可观察的 Agent 工具调用流程。"
cover: "https://images.unsplash.com/photo-1555066931-4365d14bab8c?q=80&w=1600&auto=format&fit=crop"
tags: ["Next.js", "全栈开发", "Tool Calling"]
---

最近我做了一个小型 Agent 工作台：用户在前端描述任务，服务端让模型选择工具，执行结果实时显示在时间线上，并最终保存到 SQLite。

## 前端：把等待变成可理解的过程

前端没有只放一个转圈动画，而是展示“理解目标、选择工具、执行、验证”四个阶段。每条工具调用都带有开始时间、耗时和结果摘要，失败时可以展开查看错误。

## 后端：不要直接相信模型参数

模型生成的工具参数仍然是不可信输入。我使用 Zod 校验工具名和参数结构，再在服务端检查用户权限、资源范围和调用预算。任何校验失败都会变成结构化观察结果返回给 Agent，而不是直接让整个任务崩溃。

```ts
const input = toolSchema.parse(modelCall.arguments)
const result = await tools[input.name].execute(input.params)
await saveTrace({ input, result })
```

## 数据层：同时保存结果和轨迹

最终答案适合展示，执行轨迹适合调试。我将两者分开存储：任务表保存目标与状态，事件表按时间记录模型决策、工具调用和验证结果。

这个结构不复杂，却让 Agent 从“偶尔能用的演示”变成了“出了问题可以定位的系统”。
