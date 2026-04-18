import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Calendar, Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { siteConfig } from "@/config/site";
import { ShareButton } from "@/components/pwa/ShareButton";

interface Post {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  content: string;
  cover_image_url: string | null;
  category: string | null;
  published_at: string | null;
  reading_time: number | null;
  meta_title: string | null;
  meta_description: string | null;
}

export const Route = createFileRoute("/blog/$slug")({
  loader: async ({ params }) => {
    const { data, error } = await supabase
      .from("blog_posts")
      .select("*")
      .eq("slug", params.slug)
      .eq("status", "published")
      .maybeSingle();
    if (error || !data) throw notFound();
    return { post: data as Post };
  },
  head: ({ loaderData }) => {
    const post = loaderData?.post;
    if (!post) return { meta: [{ title: "Yazı bulunamadı" }] };
    const title = post.meta_title || `${post.title} — ${siteConfig.name}`;
    const desc = post.meta_description || post.excerpt || "";
    const meta = [
      { title },
      { name: "description", content: desc },
      { property: "og:title", content: title },
      { property: "og:description", content: desc },
      { property: "og:type", content: "article" },
    ];
    if (post.cover_image_url) {
      meta.push(
        { property: "og:image", content: post.cover_image_url },
        { name: "twitter:image", content: post.cover_image_url },
      );
    }
    return { meta };
  },
  notFoundComponent: () => (
    <div className="container mx-auto px-4 py-20 text-center">
      <h1 className="text-3xl font-bold">Yazı bulunamadı</h1>
      <Link to="/blog" className="mt-4 inline-block text-brand underline">Bloga dön</Link>
    </div>
  ),
  component: PostPage,
});

function PostPage() {
  const { post } = Route.useLoaderData();
  const [html, setHtml] = useState<string>("");

  useEffect(() => {
    // Çok hafif markdown → HTML: heading, list, paragraph, bold/italic, link.
    setHtml(renderMarkdown(post.content));
    // view count artır (best-effort)
    supabase.rpc as unknown; // keep types happy
    void incrementViewCount(post.id);
  }, [post.content, post.id]);

  return (
    <article className="container mx-auto max-w-3xl px-4 py-12 md:py-16">
      <Link to="/blog" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="mr-1 h-4 w-4" /> Tüm yazılar
      </Link>
      {post.category && (
        <p className="mt-6 text-sm font-medium uppercase tracking-wider text-brand">{post.category}</p>
      )}
      <h1 className="mt-2 text-3xl font-bold tracking-tight md:text-5xl">{post.title}</h1>
      <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
        {post.published_at && (
          <span className="inline-flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> {new Date(post.published_at).toLocaleDateString("tr-TR")}</span>
        )}
        {post.reading_time && (
          <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {post.reading_time} dk okuma</span>
        )}
        <ShareButton
          title={post.title}
          text={post.excerpt ?? post.title}
          label="Paylaş"
          className="ml-auto"
        />
      </div>
      {post.cover_image_url && (
        <img src={post.cover_image_url} alt={post.title} className="mt-8 aspect-[16/9] w-full rounded-2xl object-cover" />
      )}
      <div
        className="prose prose-neutral mt-8 max-w-none prose-headings:font-bold prose-h2:mt-8 prose-h2:text-2xl prose-h3:text-xl prose-a:text-brand"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </article>
  );
}

async function incrementViewCount(id: string) {
  try {
    const { data } = await supabase.from("blog_posts").select("view_count").eq("id", id).single();
    if (data) await supabase.from("blog_posts").update({ view_count: (data.view_count ?? 0) + 1 }).eq("id", id);
  } catch { /* ignore */ }
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}
function inline(s: string) {
  return escapeHtml(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/\[(.+?)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
}
function renderMarkdown(md: string) {
  const lines = md.split(/\r?\n/);
  let html = "";
  let inList = false;
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (/^###\s+/.test(line)) { if (inList) { html += "</ul>"; inList = false; } html += `<h3>${inline(line.replace(/^###\s+/, ""))}</h3>`; continue; }
    if (/^##\s+/.test(line)) { if (inList) { html += "</ul>"; inList = false; } html += `<h2>${inline(line.replace(/^##\s+/, ""))}</h2>`; continue; }
    if (/^#\s+/.test(line)) { if (inList) { html += "</ul>"; inList = false; } html += `<h1>${inline(line.replace(/^#\s+/, ""))}</h1>`; continue; }
    if (/^[-*]\s+/.test(line)) { if (!inList) { html += "<ul>"; inList = true; } html += `<li>${inline(line.replace(/^[-*]\s+/, ""))}</li>`; continue; }
    if (line === "") { if (inList) { html += "</ul>"; inList = false; } continue; }
    if (inList) { html += "</ul>"; inList = false; }
    html += `<p>${inline(line)}</p>`;
  }
  if (inList) html += "</ul>";
  return html;
}
