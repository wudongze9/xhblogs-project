import { redirect } from 'next/navigation';
import AdminLoginForm from '@/components/admin/AdminLoginForm';
import { isAdminAuthenticated } from '@/lib/admin-auth';
export const instant = false;

export default async function AdminLoginPage() {
  if (await isAdminAuthenticated()) redirect('/admin');

  return (
    <main className="relative mx-auto flex min-h-screen w-[92%] max-w-md items-center py-16">
      <section className="admin-card w-full p-7 sm:p-9">
        <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-2xl admin-bg-accent-soft text-2xl font-black text-[var(--xh-admin-accent)]">星</div>
        <p className="admin-eyebrow text-center">Private Console</p>
        <h1 className="mb-2 text-center text-3xl font-black">个人博客管理</h1>
        <p className="mb-8 text-center text-sm text-[var(--xh-admin-subtle)]">登录后编辑和发布站点内容。</p>
        <AdminLoginForm />
        <p className="mt-7 text-center text-[10px] text-[var(--xh-admin-subtle)]">隐藏地址 · 禁止搜索引擎收录</p>
      </section>
    </main>
  );
}
