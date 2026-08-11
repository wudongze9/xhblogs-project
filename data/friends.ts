// 首次启动时导入 SQLite 的示例技术站点。
export interface Friend {
  id: string;
  name: string;
  url: string;
  description: string;
  avatar: string;
  themeColor: string;
}

export const friendsData: Friend[] = [
  {
    id: "mdn",
    name: "MDN Web Docs",
    description: "日常开发最常翻阅的 Web 平台参考资料。",
    avatar: "https://developer.mozilla.org/favicon-48x48.cbbd161b.png",
    url: "https://developer.mozilla.org/",
    themeColor: "rgba(37, 99, 235, 0.5)",
  },
  {
    id: "nextjs-docs",
    name: "Next.js Docs",
    description: "跟随版本更新学习 App Router、服务端渲染和缓存模型。",
    avatar: "https://nextjs.org/favicon.ico",
    url: "https://nextjs.org/docs",
    themeColor: "rgba(15, 23, 42, 0.55)",
  },
  {
    id: "hugging-face",
    name: "Hugging Face",
    description: "模型、数据集与 AI 工程实践的开放社区。",
    avatar: "https://huggingface.co/front/assets/huggingface_logo-noborder.svg",
    url: "https://huggingface.co/",
    themeColor: "rgba(245, 158, 11, 0.5)",
  },
];
