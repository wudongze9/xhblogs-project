// 首次启动时导入 SQLite 的示例项目。

export type Project = {
  id: string;
  name: string;
  description: string;
  icon: string;
  githubUrl: string;
  tags: string[];
};

export const projectsData: Project[] = [
  {
    id: "agent-workbench",
    name: "Agent Workbench",
    githubUrl: "https://github.com/",
    description: "用于实验工具调用、任务规划、记忆和结果评测的 Agent 工作台，包含可观察的执行轨迹与失败重试机制。",
    icon: "🤖",
    tags: ["Next.js", "TypeScript", "Agent", "SQLite"],
  },
  {
    id: "campus-dev-hub",
    name: "Campus Dev Hub",
    githubUrl: "https://github.com/",
    description: "面向校园社团的活动与资源管理平台，实践前后端分离、权限控制、文件上传和容器化部署。",
    icon: "🧩",
    tags: ["React", "Node.js", "PostgreSQL", "Docker"],
  },
  {
    id: "rag-notebook",
    name: "RAG Notebook",
    githubUrl: "https://github.com/",
    description: "把课程笔记和技术文档构建为可检索知识库，重点记录切块、召回、引用与答案评测的工程取舍。",
    icon: "📚",
    tags: ["Python", "RAG", "Embeddings", "FastAPI"],
  },
];
