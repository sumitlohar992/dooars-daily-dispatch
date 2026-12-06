import { createFileRoute, Link } from "@tanstack/react-router";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Bot,
  Eye,
  Heart,
  ImagePlus,
  MapPin,
  MessageCircle,
  Newspaper,
  Radio,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { CATEGORIES, PAGE_SIZE, fetchArticles, timeAgo, type Article } from "@/lib/news";
import { Header, Page } from "@/components/AppShell";
import { CardSkeleton } from "@/components/ArticleCard";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dooars Khabar — Breaking news from the Dooars, Bengal & India" },
      {
        name: "description",
        content:
          "Latest local, West Bengal, national, politics, sports and entertainment news from Dooars Khabar.",
      },
      { property: "og:title", content: "Dooars Khabar — Breaking news" },
      {
        property: "og:description",
        content: "Latest local, West Bengal and national news from Dooars Khabar.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Home,
});

const TABS = ["All", ...CATEGORIES];

function SlideBar() {
  const { data } = useQuery({
    queryKey: ["slides"],
    queryFn: async () =>
      (await supabase.from("slides").select("*").order("sort").order("created_at")).data ?? [],
  });
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!data || data.length < 2) return;
    const timer = setInterval(() => setI((current) => (current + 1) % data.length), 4000);
    return () => clearInterval(timer);
  }, [data]);
  const slide = data?.[i % (data?.length || 1)];
  if (!slide) return null;

  const title = (
    <p key={slide.id} className="animate-rise truncate text-center text-sm font-bold">
      {slide.title}
    </p>
  );
  return (
    <div className="bg-sky px-4 py-2 text-secondary-foreground">
      {slide.link ? (
        <a href={slide.link} target="_blank" rel="noreferrer">
          {title}
        </a>
      ) : (
        title
      )}
    </div>
  );
}

function Ticker() {
  const { data } = useQuery({
    queryKey: ["breaking"],
    queryFn: async () => {
      const { data } = await supabase
        .from("articles")
        .select("id,title")
        .eq("is_breaking", true)
        .order("created_at", { ascending: false })
        .limit(6);
      return data ?? [];
    },
  });
  const { t } = useT();
  if (!data?.length) return null;
  const items = [...data, ...data];
  return (
    <div className="flex items-center overflow-hidden border-b bg-card">
      <span className="z-10 shrink-0 bg-breaking px-3 py-2 text-xs font-black uppercase text-breaking-foreground">
        {t("breaking")}
      </span>
      <div className="overflow-hidden">
        <div className="flex w-max animate-ticker gap-8 whitespace-nowrap py-2 pl-4 text-sm font-semibold">
          {items.map((article, index) => (
            <Link
              key={`${article.id}-${index}`}
              to="/article/$id"
              params={{ id: article.id }}
              className="hover:text-sky"
            >
              • {article.title}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

function CategoryPicker({
  selected,
  onSelect,
  vertical = false,
}: {
  selected: string;
  onSelect: (category: string) => void;
  vertical?: boolean;
}) {
  const { t } = useT();
  return (
    <nav
      aria-label={t("categories")}
      className={vertical ? "flex flex-col gap-1" : "no-scrollbar flex gap-2 overflow-x-auto"}
    >
      {TABS.map((category) => (
        <Button
          key={category}
          type="button"
          variant={selected === category ? "secondary" : "ghost"}
          size="sm"
          onClick={() => onSelect(category)}
          className={vertical ? "w-full justify-start rounded-md" : "shrink-0 rounded-full"}
          aria-pressed={selected === category}
        >
          {t(category)}
        </Button>
      ))}
    </nav>
  );
}

function Composer() {
  const { t } = useT();
  return (
    <section aria-label={t("shareNews")} className="overflow-hidden rounded-md border bg-card">
      <div className="flex items-center gap-3 p-4">
        <img src="/logo.png" alt="" className="h-10 w-10 rounded-full object-cover" />
        <Button
          asChild
          variant="ghost"
          className="h-10 min-w-0 flex-1 justify-start rounded-full border bg-muted px-4 text-muted-foreground"
        >
          <Link to="/upload" search={{}}>{t("shareNews")}</Link>
        </Button>
      </div>
      <div className="flex items-center justify-around border-t px-2 py-1">
        <Button asChild variant="ghost" size="sm" className="min-w-0 text-muted-foreground">
          <Link to="/upload" search={{}}>
            <ImagePlus className="text-primary" />
            <span className="truncate">{t("photoVideo")}</span>
          </Link>
        </Button>
        <Button asChild variant="ghost" size="sm" className="min-w-0 text-muted-foreground">
          <Link to="/live">
            <Radio className="text-breaking" />
            <span className="truncate">{t("goLive")}</span>
          </Link>
        </Button>
      </div>
    </section>
  );
}

function QuickActions() {
  const { t } = useT();
  return (
    <div className="grid grid-cols-3 gap-2 lg:hidden">
      <Button asChild variant="outline" size="sm" className="min-w-0 px-2">
        <Link to="/live">
          <Radio className="text-breaking" />
          <span className="truncate">{t("goLive")}</span>
        </Link>
      </Button>
      <Button asChild variant="outline" size="sm" className="min-w-0 px-2">
        <Link to="/assistant" search={{ mode: "ask" }}>
          <MapPin className="text-primary" />
          <span className="truncate">{t("askDooars")}</span>
        </Link>
      </Button>
      <Button asChild variant="outline" size="sm" className="min-w-0 px-2">
        <Link to="/assistant" search={{ mode: "help" }}>
          <Bot className="text-primary" />
          <span className="truncate">{t("help")}</span>
        </Link>
      </Button>
    </div>
  );
}

function TopStories({ items }: { items: Article[] }) {
  const { t } = useT();
  const stories = items.filter((article) => article.image_urls?.[0] || article.image_url).slice(0, 6);
  if (!stories.length) return null;

  return (
    <section aria-labelledby="top-stories-heading" className="space-y-3">
      <div className="flex items-center justify-between px-1">
        <h2 id="top-stories-heading" className="text-base font-bold">
          {t("topStories")}
        </h2>
        <span className="text-xs font-medium text-muted-foreground">{t("latest")}</span>
      </div>
      <div className="no-scrollbar flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1">
        {stories.map((article) => {
          const image = article.image_urls?.[0] || article.image_url;
          return (
            <Link
              key={article.id}
              to="/article/$id"
              params={{ id: article.id }}
              className="relative aspect-[4/5] w-[132px] shrink-0 snap-start overflow-hidden rounded-md border bg-muted sm:w-[148px]"
            >
              {image ? <img src={image} alt="" loading="lazy" className="h-full w-full object-cover" /> : null}
              <div className="absolute inset-0 bg-fade" />
              <div className="absolute inset-x-0 bottom-0 p-2.5 text-primary-foreground">
                <span className="text-[10px] font-bold uppercase text-sky">{t(article.category)}</span>
                <h3 className="mt-1 line-clamp-3 text-xs font-bold leading-snug">{article.title}</h3>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function NewsPost({ article }: { article: Article }) {
  const { t } = useT();
  const image = article.image_urls?.[0] || article.image_url;
  const excerpt = (article.summary || article.body.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim())
    .slice(0, 200);
  const initial = article.author_name.trim().charAt(0).toUpperCase() || "D";

  return (
    <article className="overflow-hidden rounded-md border bg-card">
      <div className="flex items-center gap-3 p-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-soft text-sm font-black text-primary">
          {initial}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{article.author_name}</p>
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <span>{timeAgo(article.created_at)}</span>
            <span aria-hidden="true">·</span>
            <span>{t(article.category)}</span>
          </p>
        </div>
        {article.is_breaking ? (
          <span className="shrink-0 rounded-sm bg-breaking px-2 py-1 text-[10px] font-black uppercase text-breaking-foreground">
            {t("breaking")}
          </span>
        ) : null}
      </div>
      <Link to="/article/$id" params={{ id: article.id }} className="block">
        <div className="px-4 pb-3">
          <h2 className="text-base font-bold leading-snug">{article.title}</h2>
          {excerpt ? <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">{excerpt}</p> : null}
        </div>
        {image ? (
          <img src={image} alt="" loading="lazy" className="max-h-[420px] w-full bg-muted object-cover" />
        ) : article.video_url ? (
          <div className="flex aspect-video items-center justify-center bg-muted text-muted-foreground">
            <Newspaper className="h-8 w-8" />
          </div>
        ) : null}
      </Link>
      <div className="flex items-center justify-between gap-3 border-t px-3 py-2">
        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <Eye className="h-4 w-4" />
          {article.views.toLocaleString("en-IN")}
        </span>
        <Button asChild variant="ghost" size="sm" className="min-w-0 text-primary">
          <Link to="/article/$id" params={{ id: article.id }}>
            <Heart />
            <MessageCircle />
            <span className="truncate">{t("readAndDiscuss")}</span>
            <ArrowUpRight />
          </Link>
        </Button>
      </div>
    </article>
  );
}

function DesktopSidebar({ selected, onSelect }: { selected: string; onSelect: (value: string) => void }) {
  const { t } = useT();
  return (
    <aside className="hidden lg:block">
      <div className="sticky top-[76px] space-y-5">
        <section>
          <h2 className="mb-2 px-3 text-xs font-bold uppercase text-muted-foreground">{t("explore")}</h2>
          <CategoryPicker selected={selected} onSelect={onSelect} vertical />
        </section>
      </div>
    </aside>
  );
}

function DesktopShortcuts() {
  const { t } = useT();
  return (
    <aside className="hidden lg:block">
      <div className="sticky top-[76px]">
        <h2 className="mb-2 px-3 text-xs font-bold uppercase text-muted-foreground">{t("quickLinks")}</h2>
        <nav className="divide-y rounded-md border bg-card">
          <Link to="/live" className="flex items-center gap-3 px-3 py-3 text-sm font-semibold hover:bg-muted">
            <Radio className="h-4 w-4 text-breaking" />
            {t("goLive")}
            <ArrowUpRight className="ml-auto h-4 w-4 text-muted-foreground" />
          </Link>
          <Link to="/assistant" search={{ mode: "ask" }} className="flex items-center gap-3 px-3 py-3 text-sm font-semibold hover:bg-muted">
            <MapPin className="h-4 w-4 text-primary" />
            {t("askDooars")}
            <ArrowUpRight className="ml-auto h-4 w-4 text-muted-foreground" />
          </Link>
          <Link to="/assistant" search={{ mode: "help" }} className="flex items-center gap-3 px-3 py-3 text-sm font-semibold hover:bg-muted">
            <Bot className="h-4 w-4 text-primary" />
            {t("help")}
            <ArrowUpRight className="ml-auto h-4 w-4 text-muted-foreground" />
          </Link>
        </nav>
      </div>
    </aside>
  );
}

function Home() {
  const [tab, setTab] = useState("Local");
  const { t } = useT();
  const sentinel = useRef<HTMLDivElement>(null);
  const query = useInfiniteQuery({
    queryKey: ["feed", tab],
    queryFn: ({ pageParam }) => fetchArticles({ category: tab, page: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (last, all) => (last.length === PAGE_SIZE ? all.length : undefined),
  });
  const articles = query.data?.pages.flat() ?? [];

  useEffect(() => {
    const element = sentinel.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && query.hasNextPage && !query.isFetchingNextPage) {
          query.fetchNextPage();
        }
      },
      { rootMargin: "300px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [query]);

  return (
    <div className="relative isolate min-h-screen">
      <Header />
      <SlideBar />
      <Ticker />
      <div className="sticky top-14 z-20 border-b bg-card lg:hidden">
        <div className="mx-auto max-w-xl px-4 py-2.5 md:max-w-3xl">
          <CategoryPicker selected={tab} onSelect={setTab} />
        </div>
      </div>
      <Page>
        <div className="grid gap-4 pt-4 lg:grid-cols-[176px_minmax(0,1fr)_208px] lg:gap-5">
          <DesktopSidebar selected={tab} onSelect={setTab} />
          <main className="min-w-0 space-y-4">
            <div className="flex items-center justify-between px-1">
              <h1 className="text-xl font-black">{t("newsFeed")}</h1>
              <span className="text-xs font-medium text-muted-foreground">{t(tab)}</span>
            </div>
            <Composer />
            <QuickActions />
            {query.isLoading ? (
              Array.from({ length: 4 }).map((_, index) => <CardSkeleton key={index} />)
            ) : (
              <>
                {query.isError ? (
                  <div
                    role="alert"
                    className="flex items-center justify-between gap-3 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm"
                  >
                    <p>{t("newsLoadError")}</p>
                    <Button type="button" variant="link" size="sm" onClick={() => query.refetch()}>
                      {t("retry")}
                    </Button>
                  </div>
                ) : null}
                {articles.length ? <TopStories items={articles} /> : null}
                <section aria-label={t("newsFeed")} className="space-y-3">
                  {articles.map((article) => <NewsPost key={article.id} article={article} />)}
                  {!articles.length && !query.isError ? (
                    <p className="rounded-md border bg-card p-10 text-center text-muted-foreground">{t("noNews")}</p>
                  ) : null}
                </section>
              </>
            )}
            <div ref={sentinel} />
            {query.isFetchingNextPage ? <CardSkeleton /> : null}
            {!query.hasNextPage && articles.length > 0 ? (
              <p className="py-4 text-center text-xs text-muted-foreground">{t("caughtUp")}</p>
            ) : null}
          </main>
          <DesktopShortcuts />
        </div>
      </Page>
    </div>
  );
}
