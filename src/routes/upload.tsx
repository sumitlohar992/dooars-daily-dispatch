import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Bold, Heading2, ImagePlus, Italic, Loader2, Video, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { TablesInsert } from "@/integrations/supabase/types";
import { useAuth } from "@/hooks/use-auth";
import { CATEGORIES } from "@/lib/news";
import { Header, Page } from "@/components/AppShell";
import { SignInPrompt } from "@/components/SignInPrompt";
import { useT } from "@/lib/i18n";

export const Route = createFileRoute("/upload")({
  head: () => ({
    meta: [
      { title: "Upload News — Dooars Khabar" },
      { name: "description", content: "Share a news story from your area with photos or video." },
      { property: "og:title", content: "Upload your news — Dooars Khabar" },
      { property: "og:description", content: "Be a citizen reporter on Dooars Khabar." },
    ],
  }),
  validateSearch: (s: Record<string, unknown>) => ({
    edit: typeof s["edit"] === "string" ? s["edit"] : undefined,
  }),
  component: UploadPage,
});

const MEDIA_MIME_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
  m4v: "video/x-m4v",
};

type ArticleContentFields = Omit<TablesInsert<"articles">, "author_id" | "author_name">;

async function uploadFile(userId: string, file: File) {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  const contentType = file.type || MEDIA_MIME_TYPES[extension];
  if (!contentType || !Object.values(MEDIA_MIME_TYPES).includes(contentType)) {
    throw new Error(
      `This file format (${file.type || extension || "unknown"}) is not supported. Use JPG, PNG, WebP, GIF, MP4, WebM, MOV, or M4V.`,
    );
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${userId}/${crypto.randomUUID()}-${safeName}`;
  const { error: uploadError } = await supabase.storage
    .from("media")
    .upload(path, file, { contentType, upsert: false });
  if (uploadError) {
    throw new Error(`Could not upload media: ${uploadError.message}`);
  }

  // Keep the intended ten-year signed URL, but still let publishing work when
  // the Supabase project's max signed-URL lifetime is configured lower.
  const requestedExpiry = 60 * 60 * 24 * 365 * 10;
  const { data, error } = await supabase.storage
    .from("media")
    .createSignedUrl(path, requestedExpiry);
  if (!error && data?.signedUrl) return data.signedUrl;

  const firstError = error?.message ?? "Supabase returned no signed URL";
  const { data: fallbackData, error: fallbackError } = await supabase.storage
    .from("media")
    .createSignedUrl(path, 60 * 60 * 24 * 365);
  if (!fallbackError && fallbackData?.signedUrl) return fallbackData.signedUrl;

  throw new Error(
    `Media uploaded, but a view link could not be created. ${fallbackError?.message ?? firstError}`,
  );
}

/** Grabs a frame ~1s into the video and returns it as a JPEG file for the thumbnail. */
function videoThumbnail(file: File): Promise<File | null> {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    const url = URL.createObjectURL(file);
    const done = (f: File | null) => {
      URL.revokeObjectURL(url);
      resolve(f);
    };
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.src = url;
    v.onloadeddata = () => {
      v.currentTime = Math.min(1, (v.duration || 2) / 2);
    };
    v.onseeked = () => {
      const c = document.createElement("canvas");
      const scale = Math.min(1, 1280 / (v.videoWidth || 1280));
      c.width = (v.videoWidth || 1280) * scale;
      c.height = (v.videoHeight || 720) * scale;
      c.getContext("2d")?.drawImage(v, 0, 0, c.width, c.height);
      c.toBlob(
        (b) => done(b ? new File([b], "thumbnail.jpg", { type: "image/jpeg" }) : null),
        "image/jpeg",
        0.85,
      );
    };
    v.onerror = () => done(null);
    setTimeout(() => done(null), 15000);
  });
}

function UploadPage() {
  const { edit } = Route.useSearch();
  const { user, displayName, loading } = useAuth();
  const nav = useNavigate();
  const qc = useQueryClient();
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<string>("Local");
  const [body, setBody] = useState("");
  const [images, setImages] = useState<File[]>([]);
  const [imageIsAi, setImageIsAi] = useState(false);
  const [video, setVideo] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const { t } = useT();
  const [existing, setExisting] = useState<{
    image_url: string | null;
    image_urls: string[];
    image_urls_ai: string[];
    image_is_ai: boolean;
    video_url: string | null;
  } | null>(null);
  useEffect(() => {
    if (!edit) {
      setExisting(null);
      return;
    }
    supabase
      .from("articles")
      .select("*")
      .eq("id", edit)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        setTitle(data.title);
        setCategory(data.category);
        setBody(data.body);
        setExisting({
          image_url: data.image_url,
          image_urls: data.image_urls_ai?.length
            ? data.image_urls_ai
            : data.image_urls?.length
              ? data.image_urls
              : data.image_url
                ? [data.image_url]
                : [],
          image_urls_ai: data.image_urls_ai ?? [],
          image_is_ai: data.image_is_ai,
          video_url: data.video_url,
        });
      });
  }, [edit]);

  if (loading)
    return (
      <>
        <Header title={t("uploadNews")} />
        <Page>
          <div />
        </Page>
      </>
    );
  if (!user)
    return (
      <>
        <Header title={t("uploadNews")} />
        <Page>
          <SignInPrompt message={t("signInUpload")} />
        </Page>
      </>
    );

  const wrap = (before: string, after = before) => {
    const el = bodyRef.current;
    if (!el) return undefined;
    const { selectionStart: s, selectionEnd: e } = el;
    const sel = body.slice(s, e) || "text";
    setBody(body.slice(0, s) + before + sel + after + body.slice(e));
    requestAnimationFrame(() => el.focus());
    return undefined;
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (title.trim().length < 5) {
      toast.error("Please write a headline (at least 5 letters)");
      return;
    }
    if (body.trim().length < 20) {
      toast.error("Please write a little more about the story");
      return;
    }
    setBusy(true);
    try {
      const thumb = images.length === 0 && video ? await videoThumbnail(video) : null;
      const uploadedImages = await Promise.all(images.map((image) => uploadFile(user.id, image)));
      const existingImages = existing?.image_urls_ai?.length
        ? existing.image_urls_ai
        : (existing?.image_urls ?? (existing?.image_url ? [existing.image_url] : []));
      const final_image_urls = uploadedImages.length
        ? [...existingImages, ...uploadedImages]
        : thumb
          ? [await uploadFile(user.id, thumb)]
          : existingImages;
      const image_url = final_image_urls[0] ?? null;
      const image_is_ai = images.length
        ? imageIsAi
        : thumb
          ? false
          : (existing?.image_is_ai ?? false);
      const video_url = video ? await uploadFile(user.id, video) : (existing?.video_url ?? null);
      const summary = body.replace(/[#*]/g, "").trim().split("\n")[0]?.slice(0, 160) ?? "";
      const fields: ArticleContentFields = {
        title: title.trim(),
        category,
        body,
        summary,
        image_url,
        image_urls: final_image_urls,
        image_urls_ai: final_image_urls,
        image_is_ai,
        video_url,
      };
      const fieldsWithoutAiUrls: ArticleContentFields = {
        title: title.trim(),
        category,
        body,
        summary,
        image_url,
        image_urls: final_image_urls,
        image_is_ai,
        video_url,
      };
      const fieldsWithoutAiUrlsAndFlag: ArticleContentFields = {
        title: title.trim(),
        category,
        body,
        summary,
        image_url,
        image_urls: final_image_urls,
        video_url,
      };
      const fieldsWithoutGallery: ArticleContentFields = {
        title: title.trim(),
        category,
        body,
        summary,
        image_url,
        video_url,
      };
      const attempts: ArticleContentFields[] = [
        fields,
        fieldsWithoutAiUrls,
        fieldsWithoutAiUrlsAndFlag,
        fieldsWithoutGallery,
      ];
      let data: { id: string } | null = null;
      let error: { code?: string; message: string } | null = null;
      let galleryColumnsUnavailable = false;
      for (const [index, attempt] of attempts.entries()) {
        const result = edit
          ? await supabase.from("articles").update(attempt).eq("id", edit).select("id").single()
          : await supabase
              .from("articles")
              .insert({ ...attempt, author_id: user.id, author_name: displayName })
              .select("id")
              .single();
        data = result.data;
        error = result.error;
        if (!error) {
          galleryColumnsUnavailable = index === 3;
          break;
        }
        const missingColumn = error.message.match(
          /could not find the '([^']+)' column of 'articles' in the schema cache/i,
        )?.[1];
        if (
          !missingColumn ||
          !["image_urls_ai", "image_urls", "image_is_ai"].includes(missingColumn) ||
          index === attempts.length - 1
        ) {
          throw error;
        }
      }
      if (error) throw error;
      if (!data) throw new Error("The article could not be saved.");
      qc.invalidateQueries({ queryKey: ["article", data.id] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["feed"] });
      qc.invalidateQueries({ queryKey: ["my-articles"] });
      if (galleryColumnsUnavailable) {
        toast.warning(
          "Your post was saved, but only the first photo could be stored. Apply the latest database migration to enable photo galleries.",
        );
      } else {
        toast.success(edit ? "Changes saved" : "Your news is live!");
      }
      nav({ to: "/article/$id", params: { id: data.id } });
    } catch (e) {
      toast.error((e as Error).message || "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  const label = "mb-1.5 block text-sm font-bold";
  const field = "w-full rounded-xl border bg-card px-4 outline-none focus:ring-2 focus:ring-ring";

  return (
    <>
      <Header title={edit ? "Edit post" : t("uploadNews")} />
      <Page>
        <form onSubmit={submit} className="space-y-5 p-4">
          <div>
            <label className={label}>{t("headline")}</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={150}
              placeholder={t("whatHappened")}
              className={`${field} h-12 text-lg font-semibold`}
            />
          </div>

          <div>
            <label className={label}>{t("category")}</label>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((c) => (
                <button
                  type="button"
                  key={c}
                  onClick={() => setCategory(c)}
                  className={`rounded-full px-4 py-2 text-sm font-semibold ${category === c ? "bg-sky text-secondary-foreground" : "bg-muted text-muted-foreground"}`}
                >
                  {t(c)}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <MultiImagePicker
              icon={<ImagePlus className="h-6 w-6" />}
              label={t("addPhoto")}
              files={images}
              onChange={(files) => {
                setImages(files);
                setImageIsAi(false);
              }}
            />
            <MediaPicker
              icon={<Video className="h-6 w-6" />}
              label={t("addVideo")}
              accept="video/*"
              file={video}
              onChange={setVideo}
            />
          </div>

          <div>
            <label className={label}>{t("fullStory")}</label>
            <div className="overflow-hidden rounded-xl border bg-card focus-within:ring-2 focus-within:ring-ring">
              <div className="flex gap-1 border-b bg-muted/50 p-1.5">
                <ToolBtn onClick={() => wrap("**")} label="Bold">
                  <Bold className="h-4 w-4" />
                </ToolBtn>
                <ToolBtn onClick={() => wrap("*")} label="Italic">
                  <Italic className="h-4 w-4" />
                </ToolBtn>
                <ToolBtn onClick={() => wrap("\n\n## ", "\n\n")} label="Heading">
                  <Heading2 className="h-4 w-4" />
                </ToolBtn>
              </div>
              <textarea
                ref={bodyRef}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={10}
                placeholder={t("storyPh")}
                className="w-full resize-y bg-transparent p-4 outline-none"
              />
            </div>
          </div>

          <button
            disabled={busy}
            className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-primary text-lg font-bold text-primary-foreground shadow-card disabled:opacity-60"
          >
            {busy ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" /> {t("publishing")}
              </>
            ) : edit ? (
              "Save changes"
            ) : (
              t("publish")
            )}
          </button>
          <p className="text-center text-xs text-muted-foreground">{t("liveNote")}</p>
        </form>
      </Page>
    </>
  );
}

function ToolBtn({
  children,
  onClick,
  label,
}: {
  children: React.ReactNode;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="rounded-md p-2 hover:bg-card"
    >
      {children}
    </button>
  );
}

function MediaPicker({
  icon,
  label,
  accept,
  file,
  onChange,
}: {
  icon: React.ReactNode;
  label: string;
  accept: string;
  file: File | null;
  onChange: (f: File | null) => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) {
      setUrl(null);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const selected = input.files?.[0] ?? null;
    input.value = "";
    if (selected && selected.size > 50 * 1024 * 1024) {
      toast.error("File is too large (max 50MB)");
      return;
    }
    onChange(selected);
  };

  return (
    <div className="relative aspect-square overflow-hidden rounded-xl border-2 border-dashed border-sky bg-sky-soft">
      {url ? (
        <>
          {file!.type.startsWith("image") ? (
            <img src={url} alt="" className="h-full w-full object-cover" />
          ) : (
            <video src={url} className="h-full w-full object-cover" muted />
          )}
          <button
            type="button"
            onClick={() => onChange(null)}
            aria-label="Remove"
            className="absolute right-1.5 top-1.5 rounded-full bg-card p-1 shadow-card"
          >
            <X className="h-4 w-4" />
          </button>
        </>
      ) : (
        <label className="flex h-full cursor-pointer flex-col items-center justify-center gap-2 text-sm font-semibold text-primary">
          {icon}
          {label}
          <input type="file" accept={accept} className="hidden" onChange={handleFileChange} />
        </label>
      )}
    </div>
  );
}

function MultiImagePicker({
  icon,
  label,
  files,
  onChange,
}: {
  icon: React.ReactNode;
  label: string;
  files: File[];
  onChange: (files: File[]) => void;
}) {
  const [urls, setUrls] = useState<string[]>([]);

  useEffect(() => {
    const objectUrls = files.map((file) => URL.createObjectURL(file));
    setUrls(objectUrls);
    return () => objectUrls.forEach((url) => URL.revokeObjectURL(url));
  }, [files]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = "";
    const oversized = selected.find((file) => file.size > 50 * 1024 * 1024);
    if (oversized) {
      toast.error("Each file must be 50MB or smaller");
      return;
    }
    const combined = [...files, ...selected].slice(0, 10);
    if (files.length + selected.length > 10) {
      toast.error("You can upload up to 10 photos");
    }
    onChange(combined);
  };

  return (
    <div className="space-y-2">
      {urls.length > 0 ? (
        <div className="grid grid-cols-2 gap-2">
          {urls.map((url, index) => (
            <div key={url} className="relative aspect-square overflow-hidden rounded-xl border">
              <img src={url} alt="" className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => onChange(files.filter((_, i) => i !== index))}
                aria-label="Remove photo"
                className="absolute right-1.5 top-1.5 rounded-full bg-card p-1 shadow-card"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
          {files.length < 10 && (
            <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-sky bg-sky-soft text-xs font-semibold text-primary">
              {icon}
              Add more
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={handleFileChange}
              />
            </label>
          )}
        </div>
      ) : (
        <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-sky bg-sky-soft text-sm font-semibold text-primary">
          {icon}
          {label}
          <input
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleFileChange}
          />
        </label>
      )}
    </div>
  );
}
